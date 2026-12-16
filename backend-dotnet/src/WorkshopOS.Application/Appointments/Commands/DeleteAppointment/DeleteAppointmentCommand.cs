using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Appointments.Commands.DeleteAppointment;

public sealed record DeleteAppointmentCommand(Guid Id) : IRequest;

public sealed class DeleteAppointmentCommandValidator : AbstractValidator<DeleteAppointmentCommand>
{
    public DeleteAppointmentCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeleteAppointmentCommandHandler : IRequestHandler<DeleteAppointmentCommand>
{
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteAppointmentCommandHandler(IAppointmentRepository appointmentRepository, IUnitOfWork unitOfWork)
    {
        _appointmentRepository = appointmentRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteAppointmentCommand command, CancellationToken cancellationToken)
    {
        var appointment = await _appointmentRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Appointment", command.Id);

        _appointmentRepository.Remove(appointment);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
