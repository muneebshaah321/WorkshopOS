using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Application.Estimates.Queries.GetEstimates;

/// <summary>
/// Returns a page of estimates supporting free-text search (number,
/// client/vehicle names, notes), status and client/vehicle identity filters.
/// </summary>
public sealed record GetEstimatesQuery(
    string? Search = null,
    string? Status = null,
    Guid? ClientId = null,
    Guid? VehicleId = null,
    int Page = 1,
    int PageSize = 15) : IRequest<PagedResult<EstimateDto>>;

public sealed class GetEstimatesQueryValidator : AbstractValidator<GetEstimatesQuery>
{
    public GetEstimatesQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Status)
            .Must(status => EstimateStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: Draft, Pending, Sent, Approved, Declined.")
            .When(x => !string.IsNullOrWhiteSpace(x.Status));
    }
}

public sealed class GetEstimatesQueryHandler : IRequestHandler<GetEstimatesQuery, PagedResult<EstimateDto>>
{
    private readonly IEstimateRepository _estimateRepository;

    public GetEstimatesQueryHandler(IEstimateRepository estimateRepository)
    {
        _estimateRepository = estimateRepository;
    }

    public async Task<PagedResult<EstimateDto>> Handle(GetEstimatesQuery query, CancellationToken cancellationToken)
    {
        EstimateStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status) && EstimateStatusMapper.TryFromLabel(query.Status, out var parsed))
        {
            status = parsed;
        }

        var (estimates, totalCount) = await _estimateRepository.GetPagedAsync(
            query.Search,
            status,
            query.ClientId,
            query.VehicleId,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<EstimateDto>(
            estimates.Select(estimate => estimate.ToDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
