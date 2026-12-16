using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Queries.GetClockSessionById;

/// <summary>
/// One attendance session by key. Elapsed minutes are recomputed on read, so a
/// still-open session shows the time it has actually run rather than the
/// snapshot taken when the page loaded.
/// </summary>
public sealed record GetClockSessionByIdQuery(string Id) : IRequest<ClockSessionDto>;

public sealed class GetClockSessionByIdQueryValidator : AbstractValidator<GetClockSessionByIdQuery>
{
    public GetClockSessionByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(ClockSession.IdMaxLength);
    }
}

public sealed class GetClockSessionByIdQueryHandler : IRequestHandler<GetClockSessionByIdQuery, ClockSessionDto>
{
    private readonly IClockSessionRepository _clockSessionRepository;

    public GetClockSessionByIdQueryHandler(IClockSessionRepository clockSessionRepository)
    {
        _clockSessionRepository = clockSessionRepository;
    }

    public async Task<ClockSessionDto> Handle(
        GetClockSessionByIdQuery query,
        CancellationToken cancellationToken)
    {
        var session = await _clockSessionRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Clock session", query.Id);

        return session.ToDto(DateTime.UtcNow);
    }
}
