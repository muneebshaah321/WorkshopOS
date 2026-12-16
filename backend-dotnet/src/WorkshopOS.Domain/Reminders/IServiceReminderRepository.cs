namespace WorkshopOS.Domain.Reminders;

public interface IServiceReminderRepository
{
    Task<ServiceReminder?> GetByIdAsync(string id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ServiceReminder>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<(IReadOnlyList<ServiceReminder> Items, int TotalCount)> GetPagedAsync(
        string? search, string? status, string? type, int page, int pageSize, CancellationToken cancellationToken = default);
    Task AddAsync(ServiceReminder reminder, CancellationToken cancellationToken = default);
    void Remove(ServiceReminder reminder);
}

