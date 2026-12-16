using FluentValidation;
using MediatR;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Queries.GetOpenClockSession;

/// <summary>
/// The session a technician is living right now, if any. The Time Tracking
/// header asks this to decide between "Clock in" and "Clock out" and to show
/// a running timer, so the answer comes from the database rather than from
/// whatever the browser last remembered.
/// </summary>
public sealed record GetOpenClockSessionQuery(string TechnicianId) : IRequest<ClockSessionDto?>;

public sealed class GetOpenClockSessionQueryValidator : AbstractValidator<GetOpenClockSessionQuery>
{
    public GetOpenClockSessionQueryValidator()
    {
        RuleFor(x => x.TechnicianId).NotEmpty();
    }
}

public sealed class GetOpenClockSessionQueryHandler
    : IRequestHandler<GetOpenClockSessionQuery, ClockSessionDto?>
{
    private readonly IClockSessionRepository _clockSessionRepository;

    public GetOpenClockSessionQueryHandler(IClockSessionRepository clockSessionRepository)
    {
        _clockSessionRepository = clockSessionRepository;
    }

    public async Task<ClockSessionDto?> Handle(
        GetOpenClockSessionQuery query,
        CancellationToken cancellationToken)
    {
        var session = await _clockSessionRepository.GetOpenByTechnicianAsync(query.TechnicianId, cancellationToken);

        return session?.ToDto(DateTime.UtcNow);
    }
}
