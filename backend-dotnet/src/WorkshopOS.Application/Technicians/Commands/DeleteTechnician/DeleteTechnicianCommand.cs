using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Technicians.Workflow;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Technicians.Commands.DeleteTechnician;

/// <summary>
/// Removes a technician from the roster. Two things protect the workshop:
/// nobody with open work can be deleted, and nobody still clocked in can be
/// deleted. Logged time entries survive either way — they carry the name the
/// timesheet printed, which is what the delete dialog promises.
/// </summary>
public sealed record DeleteTechnicianCommand(string Id) : IRequest;

public sealed class DeleteTechnicianCommandValidator : AbstractValidator<DeleteTechnicianCommand>
{
    public DeleteTechnicianCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeleteTechnicianCommandHandler : IRequestHandler<DeleteTechnicianCommand>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IWorkOrderRepository _workOrderRepository;
    private readonly IClockSessionRepository _clockSessionRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteTechnicianCommandHandler(
        ITechnicianRepository technicianRepository,
        IWorkOrderRepository workOrderRepository,
        IClockSessionRepository clockSessionRepository,
        IUnitOfWork unitOfWork)
    {
        _technicianRepository = technicianRepository;
        _workOrderRepository = workOrderRepository;
        _clockSessionRepository = clockSessionRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteTechnicianCommand command, CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Technician", command.Id);

        var assignments = await _workOrderRepository.GetAssignmentsAsync(cancellationToken);
        var openJobs = TechnicianWorkload.CountOpenAssignmentsFor(technician.Id, technician.Name, assignments);

        if (openJobs > 0)
        {
            throw new ConflictException(
                $"Cannot delete {technician.Name} — {openJobs} open work order{(openJobs == 1 ? " is" : "s are")} still assigned. Reassign them first.");
        }

        var openSession = await _clockSessionRepository.GetOpenByTechnicianAsync(technician.Id, cancellationToken);
        if (openSession is not null)
        {
            throw new ConflictException(
                $"Cannot delete {technician.Name} — they are still clocked in. Close their session first.");
        }

        _technicianRepository.Remove(technician);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
