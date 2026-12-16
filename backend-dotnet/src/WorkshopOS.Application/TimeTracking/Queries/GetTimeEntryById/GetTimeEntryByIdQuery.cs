using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Queries.GetTimeEntryById;

/// <summary>Loads a single ledger line.</summary>
public sealed record GetTimeEntryByIdQuery(string Id) : IRequest<TimeEntryDto>;

public sealed class GetTimeEntryByIdQueryValidator : AbstractValidator<GetTimeEntryByIdQuery>
{
    public GetTimeEntryByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class GetTimeEntryByIdQueryHandler : IRequestHandler<GetTimeEntryByIdQuery, TimeEntryDto>
{
    private readonly ITimeEntryRepository _timeEntryRepository;

    public GetTimeEntryByIdQueryHandler(ITimeEntryRepository timeEntryRepository)
    {
        _timeEntryRepository = timeEntryRepository;
    }

    public async Task<TimeEntryDto> Handle(GetTimeEntryByIdQuery query, CancellationToken cancellationToken)
    {
        var entry = await _timeEntryRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Time entry", query.Id);

        return entry.ToDto();
    }
}
