using FluentValidation;
using MediatR;
using WorkshopOS.Application.Appointments.DTOs;
using WorkshopOS.Application.Appointments.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Appointments.Commands.ChangeAppointmentStatus;

/// <summary>Quick-action status change (Confirm → Check In → Start → Complete). Terminal states are locked.</summary>
public sealed record ChangeAppointmentStatusCommand(Guid Id, string Status) : IRequest<AppointmentDto>;

public sealed class ChangeAppointmentStatusCommandValidator : AbstractValidator<ChangeAppointmentStatusCommand>
{
    public ChangeAppointmentStatusCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Status)
            .NotEmpty()
            .Must(status => AppointmentStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: New, Scheduled, Confirmed, Checked In, In Progress, Completed, Cancelled, No Show.");
    }
}

public sealed class ChangeAppointmentStatusCommandHandler : IRequestHandler<ChangeAppointmentStatusCommand, AppointmentDto>
{
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ChangeAppointmentStatusCommandHandler(IAppointmentRepository appointmentRepository, IUnitOfWork unitOfWork)
    {
        _appointmentRepository = appointmentRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<AppointmentDto> Handle(ChangeAppointmentStatusCommand command, CancellationToken cancellationToken)
    {
        var appointment = await _appointmentRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Appointment", command.Id);

        AppointmentStatusMapper.TryFromLabel(command.Status, out var status);
        appointment.ChangeStatus(status);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return appointment.ToDto();
    }
}
