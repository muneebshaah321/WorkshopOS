namespace WorkshopOS.Domain.Purchases;

public interface IPurchaseOrderRepository
{
    Task<PurchaseOrder?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<PurchaseOrder?> GetBySequenceNumberAsync(string sequenceNumber, CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<PurchaseOrder> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default);
    Task AddAsync(PurchaseOrder purchaseOrder, CancellationToken cancellationToken = default);
    void Remove(PurchaseOrder purchaseOrder);
}

