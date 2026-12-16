using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the WorkOrder repository: paged listing with
/// free-text search (order number, client/vehicle names, package, notes),
/// status filter and the open-by-estimate lookup used by estimate approval.
/// </summary>
internal sealed class WorkOrderRepository : IWorkOrderRepository
{
    private readonly ApplicationDbContext _context;

    public WorkOrderRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<WorkOrder?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        _context.WorkOrders.FirstOrDefaultAsync(workOrder => workOrder.Id == id, cancellationToken);

    public async Task<string> NextSequenceNumberAsync(CancellationToken cancellationToken = default)
    {
        var prefix = $"WO-{DateTime.UtcNow.Year}-";
        var numbers = await _context.WorkOrders
            .AsNoTracking()
            .Where(workOrder => workOrder.OrderNumber.StartsWith(prefix))
            .Select(workOrder => workOrder.OrderNumber)
            .ToListAsync(cancellationToken);
        var highest = numbers
            .Select(number => SequenceNumbers.TryParseSuffix(number, prefix.Length) ?? 0)
            .DefaultIfEmpty(SequenceSeed.WorkOrder)
            .Max();
        return SequenceNumbers.Format(prefix, highest + 1, padding: 3);
    }

    public async Task<(IReadOnlyList<WorkOrder> Items, int TotalCount)> GetPagedAsync(
        string? search,
        WorkOrderStatus? status,
        Guid? clientId,
        Guid? vehicleId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.WorkOrders.AsNoTracking();

        if (status.HasValue)
        {
            query = query.Where(workOrder => workOrder.Status == status.Value);
        }

        if (clientId.HasValue)
        {
            query = query.Where(workOrder => workOrder.ClientId == clientId.Value);
        }

        if (vehicleId.HasValue)
        {
            query = query.Where(workOrder => workOrder.VehicleId == vehicleId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(workOrder =>
                EF.Functions.Like(workOrder.OrderNumber, pattern) ||
                EF.Functions.Like(workOrder.ClientName, pattern) ||
                EF.Functions.Like(workOrder.VehicleName, pattern) ||
                (workOrder.PackageName != null && EF.Functions.Like(workOrder.PackageName, pattern)) ||
                (workOrder.Notes != null && EF.Functions.Like(workOrder.Notes, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(workOrder => workOrder.CreatedAtUtc)
            .ThenBy(workOrder => workOrder.OrderNumber)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task<WorkOrder?> GetOpenByEstimateIdAsync(Guid estimateId, CancellationToken cancellationToken = default) =>
        await _context.WorkOrders
            // Tracked on purpose: approve/decline mutate the returned work order.
            .Where(workOrder =>
                workOrder.EstimateId == estimateId &&
                workOrder.Status != WorkOrderStatus.Completed &&
                workOrder.Status != WorkOrderStatus.Cancelled)
            .OrderByDescending(workOrder => workOrder.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<WorkOrderAssignment>> GetAssignmentsAsync(
        CancellationToken cancellationToken = default)
    {
        var rows = await _context.WorkOrders
            .AsNoTracking()
            .Select(workOrder => new
            {
                workOrder.TechnicianId,
                workOrder.TechnicianName,
                workOrder.Status,
            })
            .ToListAsync(cancellationToken);

        return rows
            .Select(row => new WorkOrderAssignment(row.TechnicianId, row.TechnicianName, row.Status))
            .ToList();
    }

    public async Task AddAsync(WorkOrder workOrder, CancellationToken cancellationToken = default) =>
        await _context.WorkOrders.AddAsync(workOrder, cancellationToken);

    public void Remove(WorkOrder workOrder) => _context.WorkOrders.Remove(workOrder);
}
