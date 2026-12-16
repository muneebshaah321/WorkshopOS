using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Application.Technicians.Workflow;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Technicians.Queries.GetTechnicianWorkload;

/// <summary>
/// What one technician is carrying, optionally within a period: open jobs,
/// logged hours, the labour those hours are worth, overtime from their clock
/// sessions and whether they are on the floor right now. This is the endpoint
/// behind the technician detail page and the assignment picker warnings.
/// </summary>
public sealed record GetTechnicianWorkloadQuery(
    string Id,
    DateOnly? From = null,
    DateOnly? To = null) : IRequest<TechnicianWorkloadDto>;

public sealed class GetTechnicianWorkloadQueryValidator : AbstractValidator<GetTechnicianWorkloadQuery>
{
    public GetTechnicianWorkloadQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x)
            .Must(x => x.From is null || x.To is null || x.From <= x.To)
            .WithMessage("The period start cannot be after its end.");
    }
}

public sealed class GetTechnicianWorkloadQueryHandler : IRequestHandler<GetTechnicianWorkloadQuery, TechnicianWorkloadDto>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly IClockSessionRepository _clockSessionRepository;

    public GetTechnicianWorkloadQueryHandler(
        ITechnicianRepository technicianRepository,
        IWorkOrderRepository workOrderRepository,
        ITimeEntryRepository timeEntryRepository,
        IClockSessionRepository clockSessionRepository)
    {
        _technicianRepository = technicianRepository;
        _workOrderRepository = workOrderRepository;
        _timeEntryRepository = timeEntryRepository;
        _clockSessionRepository = clockSessionRepository;
    }

    public async Task<TechnicianWorkloadDto> Handle(
        GetTechnicianWorkloadQuery query,
        CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Technician", query.Id);

        var assignments = await _workOrderRepository.GetAssignmentsAsync(cancellationToken);
        var openJobs = TechnicianWorkload.CountOpenAssignmentsFor(technician.Id, technician.Name, assignments);
        var assignedJobs = TechnicianWorkload.CountAssignmentsFor(technician.Id, technician.Name, assignments);

        var totals = await _timeEntryRepository.GetTotalsForTechnicianAsync(
            technician.Id, technician.Name, query.From, query.To, cancellationToken);

        var sessions = await _clockSessionRepository.GetByTechnicianAsync(
            technician.Id, technician.Name, query.From, query.To, cancellationToken);

        var overtimeMinutes = sessions.Sum(session => session.OvertimeMinutes);
        var openSession = await _clockSessionRepository.GetOpenByTechnicianAsync(technician.Id, cancellationToken);

        return new TechnicianWorkloadDto(
            technician.Id,
            technician.Name,
            technician.IsHourlyPaid,
            technician.HourlyRate,
            assignedJobs,
            openJobs,
            totals.TotalMinutes,
            TechnicianMappings.HoursFrom(totals.TotalMinutes),
            technician.LabourValueFor(totals.TotalMinutes),
            overtimeMinutes,
            openSession is not null,
            openSession?.StartedAtUtc);
    }
}
