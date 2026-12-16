using FluentValidation;
using MediatR;
using WorkshopOS.Application.TimeTracking.DTOs;
using WorkshopOS.Application.TimeTracking.Mappings;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Application.TimeTracking.Queries.GetTimeEntrySummary;

/// <summary>
/// Timesheet totals for a period: minutes per technician, the workshop total
/// and what those hours cost at each person's hourly rate. Reports and the
/// Time Tracking header both read this instead of summing rows in the
/// browser, so the number a manager sees is the number the ledger holds.
/// </summary>
public sealed record GetTimeEntrySummaryQuery(
    DateOnly? From = null,
    DateOnly? To = null) : IRequest<TimeTrackingSummaryDto>;

public sealed class GetTimeEntrySummaryQueryValidator : AbstractValidator<GetTimeEntrySummaryQuery>
{
    public GetTimeEntrySummaryQueryValidator()
    {
        RuleFor(x => x)
            .Must(x => x.From is null || x.To is null || x.From <= x.To)
            .WithMessage("The period start cannot be after its end.");
    }
}

public sealed class GetTimeEntrySummaryQueryHandler : IRequestHandler<GetTimeEntrySummaryQuery, TimeTrackingSummaryDto>
{
    private readonly ITimeEntryRepository _timeEntryRepository;
    private readonly ITechnicianRepository _technicianRepository;

    public GetTimeEntrySummaryQueryHandler(
        ITimeEntryRepository timeEntryRepository,
        ITechnicianRepository technicianRepository)
    {
        _timeEntryRepository = timeEntryRepository;
        _technicianRepository = technicianRepository;
    }

    public async Task<TimeTrackingSummaryDto> Handle(
        GetTimeEntrySummaryQuery query,
        CancellationToken cancellationToken)
    {
        var totals = await _timeEntryRepository.GetTotalsByTechnicianAsync(query.From, query.To, cancellationToken);

        // Rates come from the roster: labour is only valued for hourly-paid
        // technicians, which is exactly how the job card computes it.
        var technicians = await _technicianRepository.GetByIdsAsync(
            totals.Select(total => total.TechnicianId).ToList(),
            cancellationToken);

        var byId = technicians.ToDictionary(technician => technician.Id, StringComparer.OrdinalIgnoreCase);

        var lines = totals
            .Select(total => new
            {
                total.TechnicianId,
                total.TechnicianName,
                total.TotalMinutes,
                total.EntryCount,
                Cost = byId.TryGetValue(total.TechnicianId, out var technician)
                    ? technician.LabourValueFor(total.TotalMinutes)
                    : 0m,
            })
            .OrderByDescending(line => line.TotalMinutes)
            .ToList();

        var totalMinutes = lines.Sum(line => line.TotalMinutes);

        return new TimeTrackingSummaryDto(
            query.From,
            query.To,
            totalMinutes,
            TimeTrackingMappings.HoursFrom(totalMinutes),
            lines.Sum(line => line.EntryCount),
            lines.Sum(line => line.Cost),
            lines
                .Select(line => new TechnicianSummaryLineDto(
                    line.TechnicianId,
                    line.TechnicianName,
                    line.TotalMinutes,
                    TimeTrackingMappings.HoursFrom(line.TotalMinutes),
                    line.EntryCount))
                .ToList());
    }
}
