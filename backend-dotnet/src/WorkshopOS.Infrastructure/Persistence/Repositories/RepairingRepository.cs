using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Repairing;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

public sealed class RepairingRepository : IRepairingRepository
{
    private readonly ApplicationDbContext _dbContext;

    public RepairingRepository(ApplicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Domain.Repairing.Repairing?> GetByIdAsync(string id, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _dbContext.Set<Domain.Repairing.Repairing>()
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
    }

    public async Task<Domain.Repairing.Repairing?> GetBySequenceNumberAsync(string sequenceNumber, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(sequenceNumber)) return null;
        return await _dbContext.Set<Domain.Repairing.Repairing>()
            .FirstOrDefaultAsync(r => r.SequenceNumber == sequenceNumber, cancellationToken);
    }

    public async Task<(IReadOnlyList<Domain.Repairing.Repairing> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Set<Domain.Repairing.Repairing>().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var st = status.Trim();
            query = query.Where(r => r.Status == st);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(r =>
                EF.Functions.Like(r.SequenceNumber, $"%{term}%") ||
                (r.ClientName != null && EF.Functions.Like(r.ClientName, $"%{term}%")) ||
                (r.VehicleName != null && EF.Functions.Like(r.VehicleName, $"%{term}%")) ||
                EF.Functions.Like(r.Fault, $"%{term}%"));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(r => r.CreatedAtUtc)
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public async Task<(IReadOnlyList<Domain.Repairing.Repairing> Items, int TotalCount)> GetInvoicesPagedAsync(
        string? search, string? paymentStatus, int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var all = await _dbContext.Set<Domain.Repairing.Repairing>()
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var invoiceRepairs = all.Where(r => !string.IsNullOrWhiteSpace(r.Invoice.InvoiceNumber)).AsEnumerable();

        if (!string.IsNullOrWhiteSpace(paymentStatus) && !paymentStatus.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var ps = paymentStatus.Trim().ToLowerInvariant();
            invoiceRepairs = invoiceRepairs.Where(r => r.Invoice.PaymentStatus == ps);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            invoiceRepairs = invoiceRepairs.Where(r =>
                r.Invoice.InvoiceNumber.ToLowerInvariant().Contains(term) ||
                r.SequenceNumber.ToLowerInvariant().Contains(term) ||
                (r.ClientName != null && r.ClientName.ToLowerInvariant().Contains(term)) ||
                (r.VehicleName != null && r.VehicleName.ToLowerInvariant().Contains(term)));
        }

        var list = invoiceRepairs.ToList();
        var total = list.Count;
        var paged = list
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        return (paged, total);
    }

    public async Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default)
    {
        var prefix = $"REP-{DateTime.UtcNow.Year}-";
        var existing = await _dbContext.Set<Domain.Repairing.Repairing>()
            .AsNoTracking()
            .Where(r => r.SequenceNumber.StartsWith(prefix))
            .Select(r => r.SequenceNumber)
            .ToListAsync(cancellationToken);

        var highest = existing
            .Select(number => SequenceNumbers.TryParseSuffix(number, prefix.Length) ?? 0)
            .DefaultIfEmpty(SequenceSeed.JobCard)
            .Max();

        return SequenceNumbers.Format(prefix, highest + 1, padding: 4);
    }

    public async Task<string> NextInvoiceNumberAsync(CancellationToken cancellationToken = default)
    {
        var prefix = $"INV-{DateTime.UtcNow.Year}-";
        var all = await _dbContext.Set<Domain.Repairing.Repairing>()
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        var existing = all
            .Where(r => !string.IsNullOrWhiteSpace(r.Invoice.InvoiceNumber) && r.Invoice.InvoiceNumber.StartsWith(prefix))
            .Select(r => r.Invoice.InvoiceNumber)
            .ToList();

        var highest = existing
            .Select(number => SequenceNumbers.TryParseSuffix(number, prefix.Length) ?? 0)
            .DefaultIfEmpty(SequenceSeed.Invoice)
            .Max();

        return SequenceNumbers.Format(prefix, highest + 1, padding: 4);
    }

    public async Task AddAsync(Domain.Repairing.Repairing repairing, CancellationToken cancellationToken = default)
    {
        await _dbContext.Set<Domain.Repairing.Repairing>().AddAsync(repairing, cancellationToken);
    }

    public void Remove(Domain.Repairing.Repairing repairing)
    {
        _dbContext.Set<Domain.Repairing.Repairing>().Remove(repairing);
    }
}

