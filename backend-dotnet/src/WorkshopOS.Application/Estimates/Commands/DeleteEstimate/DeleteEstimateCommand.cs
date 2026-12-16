using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;

namespace WorkshopOS.Application.Estimates.Commands.DeleteEstimate;

public sealed record DeleteEstimateCommand(Guid Id) : IRequest;

public sealed class DeleteEstimateCommandValidator : AbstractValidator<DeleteEstimateCommand>
{
    public DeleteEstimateCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
    }
}

public sealed class DeleteEstimateCommandHandler : IRequestHandler<DeleteEstimateCommand>
{
    private readonly IEstimateRepository _estimateRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteEstimateCommandHandler(IEstimateRepository estimateRepository, IUnitOfWork unitOfWork)
    {
        _estimateRepository = estimateRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteEstimateCommand command, CancellationToken cancellationToken)
    {
        var estimate = await _estimateRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Estimate", command.Id);

        _estimateRepository.Remove(estimate);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
