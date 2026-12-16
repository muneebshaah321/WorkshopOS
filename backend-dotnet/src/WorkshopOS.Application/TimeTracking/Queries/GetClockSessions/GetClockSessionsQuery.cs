using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Queries.GetClockSessions;

/// <summary>
/// Attendance history: who clocked in, on what job, for how long and how much
/// of that spilled into overtime. Open sessions lead the list so the floor
/// view shows the people still working.
/// </summary>
public sealed record GetClockSessionsQuery(
    string? TechnicianId = null,
    string? Status = null,
    DateTime? From = null,
    DateTime? To = null,
    int Page = 1,
    int PageSize = 25) : IRequest<PagedResult<ClockSessionDto>>;

public sealed class GetClockSessionsQueryValidator : AbstractValidator<GetClockSessionsQuery>
{
    public GetClockSessionsQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.TechnicianId).MaximumLength(ClockSession.TechnicianIdMaxLength);
        RuleFor(x => x.Status)
            .Must(status => ClockSessionStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: open, closed, cancelled.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
    }
}

public sealed class GetClockSessionsQueryHandler : IRequestHandler<GetClockSessionsQuery, PagedResult<ClockSessionDto>>
{
    private readonly IClockSessionRepository _clockSessionRepository;

    public GetClockSessionsQueryHandler(IClockSessionRepository clockSessionRepository)
    {
        _clockSessionRepository = clockSessionRepository;
    }

    public async Task<PagedResult<ClockSessionDto>> Handle(
        GetClockSessionsQuery query,
        CancellationToken cancellationToken)
    {
        ClockSessionStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status)
            && ClockSessionStatusMapper.TryFromLabel(query.Status, out var parsedStatus))
        {
            status = parsedStatus;
        }

        var (sessions, totalCount) = await _clockSessionRepository.GetPagedAsync(
            query.TechnicianId,
            status,
            query.From,
            query.To,
            query.Page,
            query.PageSize,
            cancellationToken);

        var nowUtc = DateTime.UtcNow;

        return new PagedResult<ClockSessionDto>(
            sessions.Select(session => session.ToDto(nowUtc)).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
