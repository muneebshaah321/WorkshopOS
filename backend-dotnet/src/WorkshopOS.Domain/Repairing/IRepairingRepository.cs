namespace WorkshopOS.Domain.Repairing;

public interface IRepairingRepository
{
    Task<Repairing?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<Repairing?> GetBySequenceNumberAsync(string sequenceNumber, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<Repairing> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<Repairing> Items, int TotalCount)> GetInvoicesPagedAsync(
        string? search, string? paymentStatus, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default);
    Task<string> NextInvoiceNumberAsync(CancellationToken cancellationToken = default);
    Task AddAsync(Repairing repairing, CancellationToken cancellationToken = default);
    void Remove(Repairing repairing);
}

