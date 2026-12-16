using FluentValidation;
using MediatR;
using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Application.Appointments.Mappings;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Appointments.Queries.GetAppointments;

/// <summary>
/// Returns a page of appointments supporting free-text search (reference,
/// service, problem, notes, client/vehicle/technician names), status,
/// priority, technician and scheduled-date filters.
/// </summary>
public sealed record GetAppointmentsQuery(
    string? Search = null,
    string? Status = null,
    string? Priority = null,
    string? Technician = null,
    DateTime? From = null,
    DateTime? To = null,
    int Page = 1,
    int PageSize = 15) : IRequest<PagedResult<AppointmentDto>>;

public sealed class GetAppointmentsQueryValidator : AbstractValidator<GetAppointmentsQuery>
{
    public GetAppointmentsQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Status)
            .Must(status => AppointmentStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: New, Scheduled, Confirmed, Checked In, In Progress, Completed, Cancelled, No Show.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
        RuleFor(x => x.Priority)
            .Must(priority => AppointmentPriorityMapper.TryFromLabel(priority, out _))
            .WithMessage("Priority must be one of: Low, Medium, High, Urgent.")
            .When(x => !string.IsNullOrWhiteSpace(x.Priority));
    }
}

public sealed class GetAppointmentsQueryHandler : IRequestHandler<GetAppointmentsQuery, PagedResult<AppointmentDto>>
{
    private readonly IAppointmentRepository _appointmentRepository;

    public GetAppointmentsQueryHandler(IAppointmentRepository appointmentRepository)
    {
        _appointmentRepository = appointmentRepository;
    }

    public async Task<PagedResult<AppointmentDto>> Handle(GetAppointmentsQuery query, CancellationToken cancellationToken)
    {
        AppointmentStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status) && AppointmentStatusMapper.TryFromLabel(query.Status, out var parsedStatus))
        {
            status = parsedStatus;
        }

        AppointmentPriority? priority = null;
        if (!string.IsNullOrWhiteSpace(query.Priority) && AppointmentPriorityMapper.TryFromLabel(query.Priority, out var parsedPriority))
        {
            priority = parsedPriority;
        }

        var (appointments, totalCount) = await _appointmentRepository.GetPagedAsync(
            query.Search,
            status,
            priority,
            query.Technician,
            query.From,
            query.To,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<AppointmentDto>(
            appointments.Select(appointment => appointment.ToDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
