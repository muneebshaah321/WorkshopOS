using MediatR;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Technicians.Queries.GetTechnicianStats;

/// <summary>
/// The Technicians header cards plus the floor status: how many people the
/// workshop has, how many can take work, how much open work they carry and
/// how many hours have been logged in total.
/// </summary>
public sealed record GetTechnicianStatsQuery : IRequest<TechnicianStatsDto>;

public sealed class GetTechnicianStatsQueryHandler : IRequestHandler<GetTechnicianStatsQuery, TechnicianStatsDto>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly IClockSessionRepository _clockSessionRepository;

    public GetTechnicianStatsQueryHandler(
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

    public async Task<TechnicianStatsDto> Handle(GetTechnicianStatsQuery query, CancellationToken cancellationToken)
    {
        var (total, active, hourlyPaid) = await _technicianRepository.GetStatsAsync(cancellationToken);

        var assignments = await _workOrderRepository.GetAssignmentsAsync(cancellationToken);

        // "Open job assignments" counts jobs still waiting on a person, which
        // is every open order that names one — by key or by legacy display name.
        var openAssignments = assignments.Count(assignment =>
            assignment.IsOpen
            && (!string.IsNullOrWhiteSpace(assignment.TechnicianId) || !string.IsNullOrWhiteSpace(assignment.TechnicianName)));

        var loggedMinutes = await _timeEntryRepository.SumMinutesAsync(null, null, cancellationToken);
        var openSessions = await _clockSessionRepository.CountOpenAsync(cancellationToken);

        return new TechnicianStatsDto(
            total,
            active,
            total - active,
            hourlyPaid,
            openAssignments,
            loggedMinutes,
            TechnicianMappings.HoursFrom(loggedMinutes),
            openSessions);
    }
}
