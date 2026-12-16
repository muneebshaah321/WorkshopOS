using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.DeleteTimeEntry;

/// <summary>
/// Removes a hand-written line from the ledger. Approved lines and anything
/// produced by a clock session or job card are refused: deleting a booked
/// hour without leaving a trace is how a timesheet stops being evidence.
/// </summary>
public sealed record DeleteTimeEntryCommand(string Id) : IRequest;

public sealed class DeleteTimeEntryCommandValidator : AbstractValidator<DeleteTimeEntryCommand>
{
    public DeleteTimeEntryCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeleteTimeEntryCommandHandler : IRequestHandler<DeleteTimeEntryCommand>
{
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteTimeEntryCommandHandler(ITimeEntryRepository timeEntryRepository, IUnitOfWork unitOfWork)
    {
        _timeEntryRepository = timeEntryRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteTimeEntryCommand command, CancellationToken cancellationToken)
    {
        var entry = await _timeEntryRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Time entry", command.Id);

        entry.EnsureDeletable();

        _timeEntryRepository.Remove(entry);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
