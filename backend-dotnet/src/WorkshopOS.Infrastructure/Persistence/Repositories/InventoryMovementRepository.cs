using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Inventory;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of <see cref="IInventoryMovementRepository"/>.
/// </summary>
public sealed class InventoryMovementRepository : IInventoryMovementRepository
{
    private readonly ApplicationDbContext _dbContext;

    public InventoryMovementRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<InventoryMovement?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<InventoryMovement>()
            .FirstOrDefaultAsync(m => m.Id == id, cancellationToken);
    }

    public async Task<(IReadOnlyList<InventoryMovement> Items, int TotalCount)> GetPagedAsync(
        string? search,
        string? productId,
        MovementType? type,
        MovementReferenceType? referenceType,
        DateTime? fromUtc,
        DateTime? toUtc,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<InventoryMovement>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(m =>
                EF.Functions.Like(m.ProductName, $"%{term}%") ||
                (m.Reason != null && EF.Functions.Like(m.Reason, $"%{term}%")) ||
                (m.ReferenceId != null && EF.Functions.Like(m.ReferenceId, $"%{term}%")));
        }

        if (!string.IsNullOrWhiteSpace(productId))
        {
            var pid = productId.Trim();
            query = query.Where(m => m.ProductId == pid);
        }

        if (type.HasValue)
        {
            query = query.Where(m => m.Type == type.Value);
        }

        if (referenceType.HasValue)
        {
            query = query.Where(m => m.ReferenceType == referenceType.Value);
        }

        if (fromUtc.HasValue)
        {
            query = query.Where(m => m.CreatedAtUtc >= fromUtc.Value);
        }

        if (toUtc.HasValue)
        {
            query = query.Where(m => m.CreatedAtUtc <= toUtc.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(m => m.CreatedAtUtc)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task AddAsync(InventoryMovement movement, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<InventoryMovement>().AddAsync(movement, cancellationToken);
    }

    public async Task AddRangeAsync(IEnumerable<InventoryMovement> movements, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<InventoryMovement>().AddRangeAsync(movements, cancellationToken);
    }
}

