using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Inventory.Workflow;

/// <summary>
/// EF-backed implementation of <see cref="IStockLedger"/>.
///
/// The order of operations is the whole design. For each line: read the
/// balance the product holds <em>now</em>, compare it with what the caller
/// saw, work out what is still available once other documents' reservations
/// are taken out, let the aggregate move the balance (which is where the
/// "never negative" and "no stock for services" rules live), then write a
/// ledger line describing exactly that step. Doing it in that order means a
/// line can only ever be posted for a change that actually happened, and a
/// stale read can only ever be refused — never silently absorbed.
///
/// Reservations are handled in the same pass. A document may always issue
/// what it reserved for itself: its own promise is not a blocker, the next
/// job card's is. Whatever it consumes of its own reservation is closed here,
/// which is what keeps the product's reserved total honest as parts leave.
///
/// Nothing here calls SaveChanges. Callers stage their changes and commit
/// once, so a 20-part job card either lands completely or not at all.
/// </summary>
public sealed class StockLedger : IStockLedger
{
    private readonly IProductRepository _productRepository;
    private readonly IInventoryMovementRepository _movementRepository;
    private readonly IStockReservationRepository _reservationRepository;

    public StockLedger(
        IProductRepository productRepository,
        IInventoryMovementRepository movementRepository,
        IStockReservationRepository reservationRepository)
    {
        _productRepository = productRepository;
        _movementRepository = movementRepository;
        _reservationRepository = reservationRepository;
    }

    public async Task<StockMovementOutcome> PostAsync(
        StockMovementRequest request,
        CancellationToken cancellationToken)
    {
        var outcomes = await PostRangeAsync([request], cancellationToken);
        return outcomes[0];
    }

    public async Task<IReadOnlyList<StockMovementOutcome>> PostRangeAsync(
        IReadOnlyCollection<StockMovementRequest> requests,
        CancellationToken cancellationToken)
    {
        Guard.AggregateShouldSatisfy(
            requests.Count > 0,
            "Post at least one stock movement.");

        var productIds = requests
            .Select(request => (request.ProductId ?? string.Empty).Trim())
            .Where(id => id.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var products = await _productRepository.GetByIdsAsync(productIds, cancellationToken);
        var byId = products.ToDictionary(product => product.Id, StringComparer.OrdinalIgnoreCase);

        // One read for the whole request: the availability maths needs every
        // open reservation of every product involved, and a per-line query
        // would turn a 20-part job card into 20 extra round trips.
        var reservations = await _reservationRepository.GetOpenForProductsAsync(productIds, cancellationToken);

        var reservedByProduct = reservations
            .GroupBy(reservation => reservation.ProductId, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(
                group => group.Key,
                group => group.ToList(),
                StringComparer.OrdinalIgnoreCase);

        var outcomes = new List<StockMovementOutcome>(requests.Count);
        var movements = new List<InventoryMovement>(requests.Count);

        foreach (var line in requests)
        {
            var productId = (line.ProductId ?? string.Empty).Trim();

            if (!byId.TryGetValue(productId, out var product))
            {
                throw new NotFoundException("Product", productId.Length == 0 ? "(none)" : productId);
            }

            var type = MovementTypeMapper.ParseRequired(line.Type);
            var referenceType = MovementReferenceTypeMapper.FromLabelOrDefault(line.ReferenceType);
            var referenceId = TrimToNull(line.ReferenceId);

            EnsureBalanceIsCurrent(product, line.ExpectedPreviousStock);

            var quantity = ResolveQuantity(line, type, product);

            // What the shelf would hold afterwards, before the aggregate is
            // asked to commit to it: the availability rules below read the
            // same figures the movement line is going to record.
            var projected = ProjectedBalance(type, product, line, quantity);

            var heldByOthers = HeldByOtherDocuments(product, reservedByProduct, referenceType, referenceId);
            EnsureAvailable(type, product, quantity, projected, heldByOthers);

            var previous = type switch
            {
                MovementType.StockIn => product.ReceiveStock(quantity),
                MovementType.StockOut => product.IssueStock(quantity),
                _ => line.CountedQuantity.HasValue
                    ? product.AdjustTo(line.CountedQuantity.Value)
                    : product.AdjustBy(line.Delta ?? 0m),
            };

            var movement = type switch
            {
                MovementType.StockIn => InventoryMovement.StockIn(
                    product, quantity, previous, line.Reason, referenceId, referenceType, line.CreatedBy, line.Date),
                MovementType.StockOut => InventoryMovement.StockOut(
                    product, quantity, previous, line.Reason, referenceId, referenceType, line.CreatedBy, line.Date),
                _ => InventoryMovement.Adjustment(
                    product, previous, line.Reason, referenceId, referenceType, line.CreatedBy, line.Date),
            };

            if (type == MovementType.StockOut && referenceId.Length > 0)
            {
                CloseOwnReservation(product, reservedByProduct, referenceType, referenceId, quantity, consumed: true);
            }

            movements.Add(movement);
            outcomes.Add(new StockMovementOutcome(movement, product));
        }

        await _movementRepository.AddRangeAsync(movements, cancellationToken);

        return outcomes;
    }

    public async Task<(Product Product, StockReservation Reservation)> ReserveAsync(
        string productId,
        decimal quantity,
        string? referenceType,
        string? referenceId,
        string? reservedBy,
        string? notes,
        CancellationToken cancellationToken)
    {
        var product = await _productRepository.GetByIdAsync(productId, cancellationToken)
            ?? throw new NotFoundException("Product", productId);

        product.Reserve(quantity);

        var reservation = new StockReservation(
            null,
            product.Id,
            product.Name,
            quantity,
            referenceType,
            referenceId,
            reservedBy,
            notes);

        await _reservationRepository.AddAsync(reservation, cancellationToken);

        return (product, reservation);
    }

    public async Task<IReadOnlyList<StockReservation>> ReleaseForReferenceAsync(
        string referenceType,
        string referenceId,
        string? outcome,
        CancellationToken cancellationToken)
    {
        var reference = MovementReferenceTypeMapper.ParseRequired(referenceType);
        var documentId = referenceId.Trim();

        Guard.AggregateShouldSatisfy(
            documentId.Length > 0,
            "Name the document whose reservations should be released.");

        var reservations = await _reservationRepository.GetOpenForReferenceAsync(
            reference.ToLabel(),
            documentId,
            cancellationToken);

        if (reservations.Count == 0)
        {
            return [];
        }

        var products = await _productRepository.GetByIdsAsync(
            reservations.Select(reservation => reservation.ProductId).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
            cancellationToken);

        var byId = products.ToDictionary(product => product.Id, StringComparer.OrdinalIgnoreCase);

        foreach (var reservation in reservations)
        {
            // The catalogue entry is gone but the promise was never released;
            // the units it held no longer exist, so the line simply closes.
            if (byId.TryGetValue(reservation.ProductId, out var product))
            {
                product.ReleaseReservation(reservation.Quantity);
            }

            Close(reservation, ReservationStatusMapper.ParseOutcome(outcome));
        }

        return reservations;
    }

    /// <summary>
    /// Units of this product promised to <em>other</em> open documents. The
    /// caller's own reservation is skipped: it is the same promise, not a
    /// competing one.
    /// </summary>
    private static decimal HeldByOtherDocuments(
        Product product,
        Dictionary<string, List<StockReservation>> reservedByProduct,
        MovementReferenceType referenceType,
        string referenceId)
    {
        if (!reservedByProduct.TryGetValue(product.Id, out var reservations))
        {
            return 0m;
        }

        return reservations
            .Where(reservation => reservation.IsOpen && !BelongsToDocument(reservation, referenceType, referenceId))
            .Sum(reservation => reservation.Quantity);
    }

    /// <summary>
    /// Closes the part of the issuing document's own reservation that this
    /// line actually took, so a job card that reserved 5 and issued 3 stops
    /// holding 3 and keeps holding 2.
    /// </summary>
    private static void CloseOwnReservation(
        Product product,
        Dictionary<string, List<StockReservation>> reservedByProduct,
        MovementReferenceType referenceType,
        string referenceId,
        decimal quantity,
        bool consumed)
    {
        if (!reservedByProduct.TryGetValue(product.Id, out var reservations) || quantity <= 0m)
        {
            return;
        }

        var remaining = quantity;

        foreach (var reservation in reservations.Where(
                     reservation => reservation.IsOpen && BelongsToDocument(reservation, referenceType, referenceId)))
        {
            if (remaining <= 0m)
            {
                break;
            }

            var taken = Math.Min(reservation.Quantity, remaining);
            remaining = Round(remaining - taken);

            product.ReleaseReservation(taken);
            Close(reservation, consumed ? ReservationStatus.Consumed : ReservationStatus.Released);
        }
    }

    private static bool BelongsToDocument(
        StockReservation reservation,
        MovementReferenceType referenceType,
        string referenceId) =>
        referenceId.Length > 0
            && reservation.ReferenceType == referenceType
            && string.Equals(reservation.ReferenceId ?? string.Empty, referenceId, StringComparison.OrdinalIgnoreCase);

    private static void Close(StockReservation reservation, ReservationStatus outcome)
    {
        switch (outcome)
        {
            case ReservationStatus.Consumed:
                reservation.Consume();
                break;
            case ReservationStatus.Cancelled:
                reservation.Cancel();
                break;
            default:
                reservation.Release();
                break;
        }
    }

    /// <summary>
    /// Refuses a movement whose starting balance is not the one the shelf
    /// holds now. Two advisors booking the last rotor at the same moment is
    /// the case this exists for: the second one is told, not merged.
    /// </summary>
    private static void EnsureBalanceIsCurrent(Product product, decimal? expectedPreviousStock)
    {
        if (!expectedPreviousStock.HasValue)
        {
            return;
        }

        var current = product.StockQuantity;

        if (Round(expectedPreviousStock.Value) != current)
        {
            throw new ConflictException(
                $"{product.Name} now holds {Format(current)} {product.Unit}, not {Format(expectedPreviousStock.Value)}. " +
                "The stock changed while you were working — reload the product and post the movement again.");
        }
    }

    private static decimal ResolveQuantity(StockMovementRequest line, MovementType type, Product product)
    {
        if (type != MovementType.Adjustment)
        {
            Guard.AggregateShouldSatisfy(
                line.Quantity.HasValue,
                $"Enter the quantity of {product.Name} to {(type == MovementType.StockIn ? "receive" : "issue")}.");

            return line.Quantity!.Value;
        }

        Guard.AggregateShouldSatisfy(
            line.CountedQuantity.HasValue || line.Delta.HasValue,
            $"Enter the counted quantity or the correction for {product.Name}.");

        // The ledger records an adjustment as the size of the step, whether it
        // was given as a count or as a delta.
        var previous = product.StockQuantity;
        var target = line.CountedQuantity.HasValue
            ? Round(line.CountedQuantity.Value)
            : Round(previous + line.Delta!.Value);

        return Math.Abs(target - previous);
    }

    private static decimal ProjectedBalance(MovementType type, Product product, StockMovementRequest line, decimal quantity) =>
        type switch
        {
            MovementType.StockIn => Round(product.StockQuantity + quantity),
            MovementType.StockOut => Round(product.StockQuantity - quantity),
            _ => line.CountedQuantity.HasValue
                ? Round(line.CountedQuantity.Value)
                : Round(product.StockQuantity + (line.Delta ?? 0m)),
        };

    /// <summary>
    /// The availability rule for anything that reduces the shelf. Physical
    /// stock is the hard floor and the aggregate refuses below it; what is
    /// promised to other documents is the soft floor, checked here because the
    /// product alone cannot tell whose promise is whose. The message quotes
    /// both figures — the advisor needs to know whether to release a
    /// reservation or raise a purchase order.
    /// </summary>
    private static void EnsureAvailable(
        MovementType type,
        Product product,
        decimal quantity,
        decimal projected,
        decimal heldByOthers)
    {
        if (projected >= product.StockQuantity)
        {
            return;
        }

        var reduction = Round(product.StockQuantity - projected);

        Guard.AggregateShouldSatisfy(
            reduction <= Round(product.StockQuantity - heldByOthers),
            type == MovementType.StockOut
                ? $"Only {Format(product.StockQuantity - heldByOthers)} {product.Unit} of {product.Name} are available"
                    + (heldByOthers > 0m ? $" ({Format(heldByOthers)} {product.Unit} are reserved by other open documents)" : string.Empty)
                    + $" — {Format(quantity)} cannot be issued. Restock the difference or release the reservation first."
                : $"{product.Name} cannot be adjusted down to {Format(projected)} {product.Unit}: {Format(heldByOthers)} are reserved by open documents, which leaves {Format(product.StockQuantity - heldByOthers)} free.");

        // A count that lands below zero is the aggregate's business, but a
        // count that lands below what other documents were promised is not a
        // counting problem — it is a stock problem, and it needs its own words.
        Guard.AggregateShouldSatisfy(
            projected >= 0m,
            $"{product.Name} holds {Format(product.StockQuantity)} {product.Unit}; removing {Format(reduction)} would take it below zero.");
    }

    private static string TrimToNull(string? value) => string.IsNullOrWhiteSpace(value) ? string.Empty : value.Trim();

    private static decimal Round(decimal value) => Math.Round(value, Product.QuantityDecimals, MidpointRounding.AwayFromZero);

    private static string Format(decimal value) =>
        value == Math.Truncate(value) ? value.ToString("0") : value.ToString("0.###");
}
