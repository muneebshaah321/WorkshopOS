using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Estimates.DTOs;
using WorkshopOS.Application.Estimates.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Application.Estimates.Queries.GetEstimateById;

public sealed record GetEstimateByIdQuery(Guid Id) : IRequest<EstimateDto>;

public sealed class GetEstimateByIdQueryValidator : AbstractValidator<GetEstimateByIdQuery>
{
    public GetEstimateByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class GetEstimateByIdQueryHandler : IRequestHandler<GetEstimateByIdQuery, EstimateDto>
{
    private readonly IEstimateRepository _estimateRepository;

    public GetEstimateByIdQueryHandler(IEstimateRepository estimateRepository)
    {
        _estimateRepository = estimateRepository;
    }

    public async Task<EstimateDto> Handle(GetEstimateByIdQuery query, CancellationToken cancellationToken)
    {
        var estimate = await _estimateRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Estimate", query.Id);

        return estimate.ToDto();
    }
}
