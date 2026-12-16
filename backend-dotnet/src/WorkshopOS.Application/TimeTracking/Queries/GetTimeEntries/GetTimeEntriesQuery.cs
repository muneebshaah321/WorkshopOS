using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Queries.GetTimeEntries;

/// <summary>
/// The time ledger as a page: search across technician, job reference and
/// notes, plus technician / job card / action / review-status filters and the
/// working-date range the timesheet header picks.
/// </summary>
public sealed record GetTimeEntriesQuery(
    string? Search = null,
    string? EmployeeId = null,
    string? JobCardId = null,
    string? Action = null,
    string? Status = null,
    DateOnly? From = null,
    DateOnly? To = null,
    int Page = 1,
    int PageSize = 25) : IRequest<PagedResult<TimeEntryDto>>;

public sealed class GetTimeEntriesQueryValidator : AbstractValidator<GetTimeEntriesQuery>
{
    public GetTimeEntriesQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Action)
            .Must(action => TimeEntryActionMapper.TryFromLabel(action, out _))
            .WithMessage("Action must be one of: job_labour, clock_in, clock_out, job_start, job_pause, job_complete.")
            .When(x => !string.IsNullOrWhiteSpace(x.Action));
        RuleFor(x => x.Status)
            .Must(status => TimeEntryStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: pending, approved, rejected.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
        RuleFor(x => x)
            .Must(x => x.From is null || x.To is null || x.From <= x.To)
            .WithMessage("The period start cannot be after its end.");
    }
}

public sealed class GetTimeEntriesQueryHandler : IRequestHandler<GetTimeEntriesQuery, PagedResult<TimeEntryDto>>
{
    private readonly ITimeEntryRepository _timeEntryRepository;

    public GetTimeEntriesQueryHandler(ITimeEntryRepository timeEntryRepository)
    {
        _timeEntryRepository = timeEntryRepository;
    }

    public async Task<PagedResult<TimeEntryDto>> Handle(GetTimeEntriesQuery query, CancellationToken cancellationToken)
    {
        TimeEntryAction? action = null;
        if (!string.IsNullOrWhiteSpace(query.Action)
            && TimeEntryActionMapper.TryFromLabel(query.Action, out var parsedAction))
        {
            action = parsedAction;
        }

        TimeEntryStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status)
            && TimeEntryStatusMapper.TryFromLabel(query.Status, out var parsedStatus))
        {
            status = parsedStatus;
        }

        var (entries, totalCount) = await _timeEntryRepository.GetPagedAsync(
            query.Search,
            query.EmployeeId,
            query.JobCardId,
            action,
            status,
            query.From,
            query.To,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<TimeEntryDto>(
            entries.Select(entry => entry.ToDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
