using FluentValidation;
using MediatR;
using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Application.Appointments.Mappings;
using WorkshopOS.Application.Common;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Appointments.Commands.CreateAppointment;

/// <summary>Books a service appointment for one of a client's vehicles.</summary>
public sealed record CreateAppointmentCommand(
    Guid ClientId,
    Guid VehicleId,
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

public sealed class CreateAppointmentCommandValidator : AbstractValidator<CreateAppointmentCommand>
{
    public CreateAppointmentCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.VehicleId).NotEmpty();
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

public sealed class CreateAppointmentCommandHandler : IRequestHandler<CreateAppointmentCommand, AppointmentDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateAppointmentCommandHandler(
        IClientRepository clientRepository,
        IAppointmentRepository appointmentRepository,
        IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _appointmentRepository = appointmentRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<AppointmentDto> Handle(CreateAppointmentCommand command, CancellationToken cancellationToken)
    {
        var (client, vehicle) = await ClientVehicleResolver.ResolveAsync(
            _clientRepository, command.ClientId, command.VehicleId, cancellationToken);

        var priority = AppointmentPriorityMapper.TryFromLabel(command.Priority, out var parsedPriority)
            ? parsedPriority
            : AppointmentPriority.Medium;
        var status = AppointmentStatusMapper.TryFromLabel(command.Status, out var parsedStatus)
            ? parsedStatus
            : AppointmentStatus.New;

        var sequenceNumber = await _appointmentRepository.NextSequenceNumberAsync(cancellationToken);
        var appointment = new Appointment(
            sequenceNumber,
            command.ClientId,
            client.Name,
            command.VehicleId,
            VehicleDisplay.WithParentheses(vehicle),
            command.Service,
            command.ScheduledAt,
            command.DurationMinutes ?? Appointment.DefaultDurationMinutes,
            command.Technician,
            command.TechnicianName,
            priority,
            status,
            command.Problem,
            command.Notes,
            command.IsDemo);

        await _appointmentRepository.AddAsync(appointment, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return appointment.ToDto();
    }
}
