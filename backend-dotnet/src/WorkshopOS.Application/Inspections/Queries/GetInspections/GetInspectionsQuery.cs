using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Application.Inspections.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Application.Inspections.Queries.GetInspections;

/// <summary>
/// Returns a page of inspections supporting free-text search (reference,
/// client/vehicle names, notes, recommendations), overall status and
/// client/vehicle identity filters (vehicle history).
/// </summary>
public sealed record GetInspectionsQuery(
    string? Search = null,
    string? Overall = null,
    Guid? ClientId = null,
    Guid? VehicleId = null,
    int Page = 1,
    int PageSize = 15) : IRequest<PagedResult<InspectionDto>>;

public sealed class GetInspectionsQueryValidator : AbstractValidator<GetInspectionsQuery>
{
    public GetInspectionsQueryValidator()
    {
        RuleFor(x => x.Page).GreaterThanOrEqualTo(1);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 500);
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Overall)
            .Must(overall => InspectionOverallStatusMapper.TryFromCode(overall, out _))
            .WithMessage("Overall status must be one of: pending, pass, attention, fail.")
            .When(x => !string.IsNullOrWhiteSpace(x.Overall));
    }
}

public sealed class GetInspectionsQueryHandler : IRequestHandler<GetInspectionsQuery, PagedResult<InspectionDto>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public GetInspectionsQueryHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<PagedResult<InspectionDto>> Handle(GetInspectionsQuery query, CancellationToken cancellationToken)
    {
        InspectionOverallStatus? overall = null;
        if (!string.IsNullOrWhiteSpace(query.Overall) && InspectionOverallStatusMapper.TryFromCode(query.Overall, out var parsed))
        {
            overall = parsed;
        }

        var (inspections, totalCount) = await _inspectionRepository.GetPagedAsync(
            query.Search,
            overall,
            query.ClientId,
            query.VehicleId,
            query.Page,
            query.PageSize,
            cancellationToken);

        return new PagedResult<InspectionDto>(
            inspections.Select(inspection => inspection.ToDto()).ToList(),
            query.Page,
            query.PageSize,
            totalCount);
    }
}
