using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Application.TimeTracking.Workflow;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Commands.UpdateTimeEntry;

/// <summary>
/// Corrects a ledger line before it is approved. Anything already approved,
/// or produced by a clock session, is rejected with a clear instruction to
/// reverse the workflow instead — the ledger is what payroll reads.
/// </summary>
public sealed record UpdateTimeEntryCommand(
    string Id,
    string? EmployeeId,
    string? EmployeeName,
    string? JobCardId,
    string? JobRef,
    string? Notes,
    int? DurationMinutes,
    decimal? Hours,
    DateTime? StartedAtUtc,
    DateOnly? Date) : IRequest<TimeEntryDto>;

public sealed class UpdateTimeEntryCommandValidator : AbstractValidator<UpdateTimeEntryCommand>
{
    public UpdateTimeEntryCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(TimeEntry.IdMaxLength);
        RuleFor(x => x.EmployeeId).MaximumLength(TimeEntry.EmployeeIdMaxLength);
        RuleFor(x => x.EmployeeName).MaximumLength(TimeEntry.EmployeeNameMaxLength);
        RuleFor(x => x.JobCardId).MaximumLength(TimeEntry.JobCardIdMaxLength);
        RuleFor(x => x.JobRef).MaximumLength(TimeEntry.JobRefMaxLength);
        RuleFor(x => x.Notes).MaximumLength(TimeEntry.NotesMaxLength);
        RuleFor(x => x.DurationMinutes)
            .InclusiveBetween(0, TimeEntry.MaxDurationMinutes)
            .When(x => x.DurationMinutes.HasValue);
        RuleFor(x => x.Hours)
            .InclusiveBetween(0m, 24m)
            .When(x => x.Hours.HasValue);
    }
}

public sealed class UpdateTimeEntryCommandHandler : IRequestHandler<UpdateTimeEntryCommand, TimeEntryDto>
{
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateTimeEntryCommandHandler(ITimeEntryRepository timeEntryRepository, IUnitOfWork unitOfWork)
    {
        _timeEntryRepository = timeEntryRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<TimeEntryDto> Handle(UpdateTimeEntryCommand command, CancellationToken cancellationToken)
    {
        var entry = await _timeEntryRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Time entry", command.Id);

        var minutes = TimeSpans.ToMinutes(command.DurationMinutes, command.Hours);

        entry.Update(
            command.EmployeeId ?? entry.EmployeeId,
            command.EmployeeName ?? entry.EmployeeName,
            command.JobCardId ?? entry.JobCardId,
            command.JobRef ?? entry.JobRef,
            command.Notes ?? entry.Notes,
            minutes ?? entry.DurationMinutes,
            command.StartedAtUtc ?? entry.StartedAtUtc,
            command.Date ?? entry.WorkDate);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return entry.ToDto();
    }
}
