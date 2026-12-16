using MediatR;
using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Appointments.Queries.GetAppointmentStats;

/// <summary>
/// Counts behind the Appointments page's stat cards: Today (scheduled today,
/// excluding cancelled / no-show), Upcoming (New / Scheduled / Confirmed),
/// In Workshop (Checked In / In Progress) and the terminal counters.
/// </summary>
public sealed record GetAppointmentStatsQuery : IRequest<AppointmentStatsDto>;

public sealed class GetAppointmentStatsQueryHandler : IRequestHandler<GetAppointmentStatsQuery, AppointmentStatsDto>
{
    private readonly IAppointmentRepository _appointmentRepository;

    public GetAppointmentStatsQueryHandler(IAppointmentRepository appointmentRepository)
    {
        _appointmentRepository = appointmentRepository;
    }

    public async Task<AppointmentStatsDto> Handle(GetAppointmentStatsQuery query, CancellationToken cancellationToken)
    {
        var (statusCounts, todayCount) = await _appointmentRepository.GetStatsAsync(cancellationToken);

        var upcoming =
            statusCounts.GetValueOrDefault(AppointmentStatus.New) +
            statusCounts.GetValueOrDefault(AppointmentStatus.Scheduled) +
            statusCounts.GetValueOrDefault(AppointmentStatus.Confirmed);

        var inWorkshop =
            statusCounts.GetValueOrDefault(AppointmentStatus.CheckedIn) +
            statusCounts.GetValueOrDefault(AppointmentStatus.InProgress);

        return new AppointmentStatsDto(
            todayCount,
            upcoming,
            inWorkshop,
            statusCounts.GetValueOrDefault(AppointmentStatus.Completed),
            statusCounts.GetValueOrDefault(AppointmentStatus.Cancelled));
    }
}
