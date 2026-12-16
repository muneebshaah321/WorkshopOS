using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.ChangeTimeEntryStatus;

/// <summary>
/// Reviews a timesheet line: approve it for payroll, reject it back to the
/// technician, or reopen an approved line when an audit finds a mistake.
/// </summary>
public sealed record ChangeTimeEntryStatusCommand(string Id, string Status) : IRequest<TimeEntryDto>;

public sealed class ChangeTimeEntryStatusCommandValidator : AbstractValidator<ChangeTimeEntryStatusCommand>
{
    public ChangeTimeEntryStatusCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Status)
            .Must(status => TimeEntryStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: pending, approved, rejected.");
    }
}

public sealed class ChangeTimeEntryStatusCommandHandler : IRequestHandler<ChangeTimeEntryStatusCommand, TimeEntryDto>
{
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ChangeTimeEntryStatusCommandHandler(ITimeEntryRepository timeEntryRepository, IUnitOfWork unitOfWork)
    {
        _timeEntryRepository = timeEntryRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<TimeEntryDto> Handle(ChangeTimeEntryStatusCommand command, CancellationToken cancellationToken)
    {
        var entry = await _timeEntryRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Time entry", command.Id);

        if (!TimeEntryStatusMapper.TryFromLabel(command.Status, out var requested))
        {
            throw new DomainException("Status must be one of: pending, approved, rejected.");
        }

        switch (requested)
        {
            case TimeEntryStatus.Approved:
                entry.Approve();
                break;
            case TimeEntryStatus.Rejected:
                entry.Reject();
                break;
            default:
                entry.Reopen();
                break;
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return entry.ToDto();
    }
}
