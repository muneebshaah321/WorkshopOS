using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Inspections.DTOs;
using WorkshopOS.Application.Inspections.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Application.Inspections.Queries.GetInspectionById;

public sealed record GetInspectionByIdQuery(Guid Id) : IRequest<InspectionDto>;

public sealed class GetInspectionByIdQueryValidator : AbstractValidator<GetInspectionByIdQuery>
{
    public GetInspectionByIdQueryValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class GetInspectionByIdQueryHandler : IRequestHandler<GetInspectionByIdQuery, InspectionDto>
{
    private readonly IInspectionRepository _inspectionRepository;

    public GetInspectionByIdQueryHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<InspectionDto> Handle(GetInspectionByIdQuery query, CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(query.Id, cancellationToken)
            ?? throw new NotFoundException("Inspection", query.Id);

        return inspection.ToDto();
    }
}
