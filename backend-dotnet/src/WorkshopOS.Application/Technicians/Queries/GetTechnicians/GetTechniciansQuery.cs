using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Application.Technicians.Workflow;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Technicians.Queries.GetTechnicians;

/// <summary>
/// Lists technicians with the workload columns already resolved, so the page
/// no longer has to pull every work order and time entry to fill a table.
/// </summary>
public sealed record GetTechniciansQuery(
    string? Search = null,
    string? Status = null,
    int Page = 1,
    int PageSize = 15) : IRequest<PagedResult<TechnicianDto>>;

public sealed class GetTechniciansQueryValidator : AbstractValidator<GetTechniciansQuery>
{
    public GetTechniciansQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Status)
            .Must(status => TechnicianStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: active, inactive.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
    }
}

public sealed class GetTechniciansQueryHandler : IRequestHandler<GetTechniciansQuery, PagedResult<TechnicianDto>>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly ITimeEntryRepository _timeEntryRepository;

    public GetTechniciansQueryHandler(
        ITechnicianRepository technicianRepository,
        IWorkOrderRepository workOrderRepository,
        ITimeEntryRepository timeEntryRepository)
    {
        _technicianRepository = technicianRepository;
        _workOrderRepository = workOrderRepository;
        _timeEntryRepository = timeEntryRepository;
    }

    public async Task<PagedResult<TechnicianDto>> Handle(GetTechniciansQuery query, CancellationToken cancellationToken)
    {
        TechnicianStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status)
            && TechnicianStatusMapper.TryFromLabel(query.Status, out var parsedStatus))
        {
            status = parsedStatus;
        }

        var (technicians, totalCount) = await _technicianRepository.GetPagedAsync(
            query.Search, status, query.Page, query.PageSize, cancellationToken);

        // Job and hour projections are cheap lookups; scoping them to the page
        // keeps a large workshop from turning one list call into a full scan.
        var assignments = await _workOrderRepository.GetAssignmentsAsync(cancellationToken);
        var totals = await _timeEntryRepository.GetTotalsByTechnicianAsync(null, null, cancellationToken);

        var workload = TechnicianWorkload.ForTechnicians(technicians, assignments, totals);

        var items = technicians
            .Select(technician => technician.ToDto(
                workload.TryGetValue(technician.Id, out var counts) ? counts : default))
            .ToList();

        return new PagedResult<TechnicianDto>(items, query.Page, query.PageSize, totalCount);
    }
}
