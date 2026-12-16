using MediatR;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Application.Estimates.Queries.GetEstimateStats;

/// <summary>
/// Counts behind the Estimates page's stat cards: total, awaiting decision
/// (Pending + Sent), approved, declined and the total quoted value.
/// </summary>
public sealed record GetEstimateStatsQuery : IRequest<EstimateStatsDto>;

public sealed class GetEstimateStatsQueryHandler : IRequestHandler<GetEstimateStatsQuery, EstimateStatsDto>
{
    private readonly IEstimateRepository _estimateRepository;

    public GetEstimateStatsQueryHandler(IEstimateRepository estimateRepository)
    {
        _estimateRepository = estimateRepository;
    }

    public async Task<EstimateStatsDto> Handle(GetEstimateStatsQuery query, CancellationToken cancellationToken)
    {
        var estimates = await _estimateRepository.GetAllAsync(cancellationToken);

        return new EstimateStatsDto(
            estimates.Count,
            estimates.Count(estimate => estimate.Status is EstimateStatus.Pending or EstimateStatus.Sent),
            estimates.Count(estimate => estimate.Status == EstimateStatus.Approved),
            estimates.Count(estimate => estimate.Status == EstimateStatus.Declined),
            Math.Round(estimates.Sum(estimate => estimate.Total), 2, MidpointRounding.AwayFromZero));
    }
}
