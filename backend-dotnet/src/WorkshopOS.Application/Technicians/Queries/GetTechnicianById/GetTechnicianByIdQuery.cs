using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Application.Technicians.Workflow;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Technicians.Queries.GetTechnicianById;

/// <summary>Loads one technician with their full workload, for the profile view.</summary>
public sealed record GetTechnicianByIdQuery(string Id) : IRequest<TechnicianDto>;

public sealed class GetTechnicianByIdQueryValidator : AbstractValidator<GetTechnicianByIdQuery>
{
    public GetTechnicianByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class GetTechnicianByIdQueryHandler : IRequestHandler<GetTechnicianByIdQuery, TechnicianDto>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly ITimeEntryRepository _timeEntryRepository;

    public GetTechnicianByIdQueryHandler(
        ITechnicianRepository technicianRepository,
        IWorkOrderRepository workOrderRepository,
        ITimeEntryRepository timeEntryRepository)
    {
        _technicianRepository = technicianRepository;
        _workOrderRepository = workOrderRepository;
        _timeEntryRepository = timeEntryRepository;
    }

    public async Task<TechnicianDto> Handle(GetTechnicianByIdQuery query, CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Technician", query.Id);

        var assignments = await _workOrderRepository.GetAssignmentsAsync(cancellationToken);
        var totals = await _timeEntryRepository.GetTotalsByTechnicianAsync(null, null, cancellationToken);

        var workload = TechnicianWorkload.ForTechnicians(new[] { technician }, assignments, totals);

        return technician.ToDto(workload.TryGetValue(technician.Id, out var counts) ? counts : default);
    }
}
