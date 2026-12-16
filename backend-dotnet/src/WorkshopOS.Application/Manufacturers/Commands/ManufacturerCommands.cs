using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Manufacturers.DTOs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Manufacturers;
using WorkshopOS.Domain.Models;

namespace WorkshopOS.Application.Manufacturers.Commands;

public sealed record CreateManufacturerCommand(string? Id, string Name, string? Description) : IRequest<ManufacturerDto>;

public sealed class CreateManufacturerCommandValidator : AbstractValidator<CreateManufacturerCommand>
{
    public CreateManufacturerCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Manufacturer.NameMaxLength);
        RuleFor(x => x.Description).MaximumLength(Manufacturer.DescriptionMaxLength);
    }
}

public sealed class CreateManufacturerCommandHandler : IRequestHandler<CreateManufacturerCommand, ManufacturerDto>
{
    private readonly IManufacturerRepository _repository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateManufacturerCommandHandler(IManufacturerRepository repository, IUnitOfWork unitOfWork)
    {
        _repository = repository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ManufacturerDto> Handle(CreateManufacturerCommand request, CancellationToken cancellationToken)
    {
        if (await _repository.ExistsByNameAsync(request.Name.Trim(), null, cancellationToken))
        {
            throw new ConflictException($"A manufacturer named \"{request.Name.Trim()}\" already exists.");
        }

        var manufacturer = new Manufacturer(request.Id, request.Name, request.Description);
        await _repository.AddAsync(manufacturer, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ManufacturerDto(manufacturer.Id, manufacturer.Name, manufacturer.Description, manufacturer.CreatedAtUtc, manufacturer.UpdatedAtUtc);
    }
}

public sealed record UpdateManufacturerCommand(string Id, string Name, string? Description) : IRequest<ManufacturerDto>;

public sealed class UpdateManufacturerCommandValidator : AbstractValidator<UpdateManufacturerCommand>
{
    public UpdateManufacturerCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Manufacturer.IdMaxLength);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Manufacturer.NameMaxLength);
        RuleFor(x => x.Description).MaximumLength(Manufacturer.DescriptionMaxLength);
    }
}

public sealed class UpdateManufacturerCommandHandler : IRequestHandler<UpdateManufacturerCommand, ManufacturerDto>
{
    private readonly IManufacturerRepository _repository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateManufacturerCommandHandler(IManufacturerRepository repository, IUnitOfWork unitOfWork)
    {
        _repository = repository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ManufacturerDto> Handle(UpdateManufacturerCommand request, CancellationToken cancellationToken)
    {
        var manufacturer = await _repository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Manufacturer), request.Id);

        if (await _repository.ExistsByNameAsync(request.Name.Trim(), manufacturer.Id, cancellationToken))
        {
            throw new ConflictException($"A manufacturer named \"{request.Name.Trim()}\" already exists.");
        }

        manufacturer.Update(request.Name, request.Description);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new ManufacturerDto(manufacturer.Id, manufacturer.Name, manufacturer.Description, manufacturer.CreatedAtUtc, manufacturer.UpdatedAtUtc);
    }
}

public sealed record DeleteManufacturerCommand(string Id) : IRequest<Unit>;

public sealed class DeleteManufacturerCommandHandler : IRequestHandler<DeleteManufacturerCommand, Unit>
{
    private readonly IManufacturerRepository _repository;
    private readonly IVehicleModelRepository _modelRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteManufacturerCommandHandler(
        IManufacturerRepository repository,
        IVehicleModelRepository modelRepository,
        IUnitOfWork unitOfWork)
    {
        _repository = repository;
        _modelRepository = modelRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<Unit> Handle(DeleteManufacturerCommand request, CancellationToken cancellationToken)
    {
        var manufacturer = await _repository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Manufacturer), request.Id);

        var models = await _modelRepository.GetAllAsync(null, manufacturer.Id, cancellationToken);
        if (models.Count > 0)
        {
            throw new ConflictException(
                $"Cannot delete {manufacturer.Name}: {models.Count} vehicle model(s) still belong to it. Delete or move them first.");
        }

        _repository.Remove(manufacturer);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Unit.Value;
    }
}
