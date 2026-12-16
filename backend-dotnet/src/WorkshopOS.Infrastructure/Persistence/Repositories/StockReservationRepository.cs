using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Inventory;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of <see cref="IStockReservationRepository"/>.
/// </summary>
public sealed class StockReservationRepository : IStockReservationRepository
{
    private readonly ApplicationDbContext _dbContext;

    public StockReservationRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<StockReservation?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<StockReservation>()
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
    }

    public async Task<(IReadOnlyList<StockReservation> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? productId,
        ReservationStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<StockReservation>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(r =>
                EF.Functions.Like(r.ProductName, $"%{term}%") ||
                EF.Functions.Like(r.ReferenceId, $"%{term}%"));
        }

        if (!string.IsNullOrWhiteSpace(productId))
        {
            var pid = productId.Trim();
            query = query.Where(r => r.ProductId == pid);
        }

        if (status.HasValue)
        {
            query = query.Where(r => r.Status == status.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderBy(r => r.Status == ReservationStatus.Open ? 0 : 1)
            .ThenByDescending(r => r.CreatedAtUtc)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<IReadOnlyList<StockReservation>> GetOpenForProductsAsync(
        IReadOnlyCollection<string> productIds,
        CancellationToken cancellationToken = default)
    {
        if (productIds.Count == 0) return Array.Empty<StockReservation>();
        return await _dbContext.Set<StockReservation>()
            .Where(r => productIds.Contains(r.ProductId) && r.Status == ReservationStatus.Open)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<StockReservation>> GetOpenForReferenceAsync(
        string referenceType,
        string referenceId,
        CancellationToken cancellationToken = default)
    {
        var refType = MovementReferenceTypeMapper.FromLabelOrDefault(referenceType);
        return await _dbContext.Set<StockReservation>()
            .Where(r => r.ReferenceType == refType && r.ReferenceId == referenceId && r.Status == ReservationStatus.Open)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> CountOpenForProductAsync(string productId, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(productId)) return 0;
        return await _dbContext.Set<StockReservation>()
            .CountAsync(r => r.ProductId == productId && r.Status == ReservationStatus.Open, cancellationToken);
    }

    public async Task AddAsync(StockReservation reservation, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<StockReservation>().AddAsync(reservation, cancellationToken);
    }
}

