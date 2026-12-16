using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Inspections;

namespace WorkshopOS.Application.Inspections.Commands.DeleteInspection;

public sealed record DeleteInspectionCommand(Guid Id) : IRequest;

public sealed class DeleteInspectionCommandValidator : AbstractValidator<DeleteInspectionCommand>
{
    public DeleteInspectionCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeleteInspectionCommandHandler : IRequestHandler<DeleteInspectionCommand>
{
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteInspectionCommandHandler(IInspectionRepository inspectionRepository, IUnitOfWork unitOfWork)
    {
        _inspectionRepository = inspectionRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteInspectionCommand command, CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Inspection", command.Id);

        _inspectionRepository.Remove(inspection);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
