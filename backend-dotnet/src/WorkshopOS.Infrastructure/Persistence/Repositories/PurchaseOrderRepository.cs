using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Purchases;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class PurchaseOrderRepository : IPurchaseOrderRepository
{
    private readonly ApplicationDbContext _dbContext;

    public PurchaseOrderRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<PurchaseOrder?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<PurchaseOrder>().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
    }

    public async Task<PurchaseOrder?> GetBySequenceNumberAsync(string sequenceNumber, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(sequenceNumber)) return null;
        return await _dbContext.Set<PurchaseOrder>().FirstOrDefaultAsync(p => p.SequenceNumber == sequenceNumber, cancellationToken);
    }

    public async Task<(IReadOnlyList<PurchaseOrder> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<PurchaseOrder>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var st = status.Trim();
            query = query.Where(p => p.Status == st);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p =>
                EF.Functions.Like(p.SequenceNumber, $"%{term}%") ||
                (p.SupplierName != null && EF.Functions.Like(p.SupplierName, $"%{term}%")) ||
                (p.Notes != null && EF.Functions.Like(p.Notes, $"%{term}%")));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(p => p.CreatedAtUtc)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default)
    {
        var prefix = SequenceNumbers.YearPrefix("PO");
        var existing = await _dbContext.Set<PurchaseOrder>()
            .AsNoTracking()
            .Where(p => p.SequenceNumber.StartsWith(prefix))
            .Select(p => p.SequenceNumber)
            .ToListAsync(cancellationToken);

        return SequenceNumbers.Next(existing, prefix, SequenceSeed.PurchaseOrder, padding: 4);
    }

    public async Task AddAsync(PurchaseOrder purchaseOrder, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<PurchaseOrder>().AddAsync(purchaseOrder, cancellationToken);
    }

    public void Remove(PurchaseOrder purchaseOrder)
    {
        _dbContext.Set<PurchaseOrder>().Remove(purchaseOrder);
    }
}

