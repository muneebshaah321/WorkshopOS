using FluentValidation;
using MediatR;
using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Application.Appointments.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Appointments.Commands.UpdateAppointment;

/// <summary>Replaces an appointment's details (the UI's edit form, including status).</summary>
public sealed record UpdateAppointmentCommand(
    Guid Id,
    string Service,
    DateTime? ScheduledAt,
    int? DurationMinutes,
    string? Technician,
    string? TechnicianName,
    string? Priority,
    string? Status,
    string Problem,
    string? Notes,
    bool IsDemo) : IRequest<AppointmentDto>;

public sealed class UpdateAppointmentCommandValidator : AbstractValidator<UpdateAppointmentCommand>
{
    public UpdateAppointmentCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Service).NotEmpty().MaximumLength(Appointment.ServiceMaxLength);
        RuleFor(x => x.Problem).NotEmpty().MaximumLength(Appointment.ProblemMaxLength);
        RuleFor(x => x.Notes).MaximumLength(Appointment.NotesMaxLength);
        RuleFor(x => x.DurationMinutes)
            .InclusiveBetween(Appointment.MinDurationMinutes, Appointment.MaxDurationMinutes)
            .WithMessage($"Duration must be between {Appointment.MinDurationMinutes} and {Appointment.MaxDurationMinutes} minutes.")
            .When(x => x.DurationMinutes.HasValue);
        RuleFor(x => x.Priority)
            .Must(priority => AppointmentPriorityMapper.TryFromLabel(priority, out _))
            .WithMessage("Priority must be one of: Low, Medium, High, Urgent.")
            .When(x => !string.IsNullOrWhiteSpace(x.Priority));
        RuleFor(x => x.Status)
            .Must(status => AppointmentStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: New, Scheduled, Confirmed, Checked In, In Progress, Completed, Cancelled, No Show.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
        RuleFor(x => x.Technician).MaximumLength(Appointment.TechnicianIdMaxLength);
        RuleFor(x => x.TechnicianName).MaximumLength(Appointment.TechnicianNameMaxLength);
    }
}

public sealed class UpdateAppointmentCommandHandler : IRequestHandler<UpdateAppointmentCommand, AppointmentDto>
{
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateAppointmentCommandHandler(IAppointmentRepository appointmentRepository, IUnitOfWork unitOfWork)
    {
        _appointmentRepository = appointmentRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<AppointmentDto> Handle(UpdateAppointmentCommand command, CancellationToken cancellationToken)
    {
        var appointment = await _appointmentRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Appointment", command.Id);

        var priority = AppointmentPriorityMapper.TryFromLabel(command.Priority, out var parsedPriority)
            ? parsedPriority
            : appointment.Priority;
        var status = AppointmentStatusMapper.TryFromLabel(command.Status, out var parsedStatus)
            ? parsedStatus
            : appointment.Status;

        appointment.UpdateDetails(
            command.Service,
            command.ScheduledAt,
            command.DurationMinutes ?? appointment.DurationMinutes,
            command.Technician ?? appointment.TechnicianId,
            command.TechnicianName ?? appointment.TechnicianName,
            priority,
            status,
            command.Problem,
            command.Notes,
            command.IsDemo);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return appointment.ToDto();
    }
}
