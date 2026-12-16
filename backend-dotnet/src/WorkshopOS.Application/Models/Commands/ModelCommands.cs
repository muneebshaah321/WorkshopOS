using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Models.DTOs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Manufacturers;
using WorkshopOS.Domain.Models;

namespace WorkshopOS.Application.Models.Commands;

public sealed record CreateVehicleModelCommand(string? Id, string ManufacturerId, string Name, string? VinNumber)
    : IRequest<VehicleModelDto>;

public sealed class CreateVehicleModelCommandValidator : AbstractValidator<CreateVehicleModelCommand>
{
    public CreateVehicleModelCommandValidator()
    {
        RuleFor(x => x.ManufacturerId).NotEmpty().MaximumLength(VehicleModel.ManufacturerIdMaxLength);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(VehicleModel.NameMaxLength);
        RuleFor(x => x.VinNumber).MaximumLength(VehicleModel.VinNumberMaxLength);
    }
}

public sealed class CreateVehicleModelCommandHandler : IRequestHandler<CreateVehicleModelCommand, VehicleModelDto>
{
    private readonly IVehicleModelRepository _modelRepository;
    private readonly IManufacturerRepository _manufacturerRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateVehicleModelCommandHandler(
        IVehicleModelRepository modelRepository,
        IManufacturerRepository manufacturerRepository,
        IUnitOfWork unitOfWork)
    {
        _modelRepository = modelRepository;
        _manufacturerRepository = manufacturerRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<VehicleModelDto> Handle(CreateVehicleModelCommand request, CancellationToken cancellationToken)
    {
        var manufacturer = await _manufacturerRepository.GetByIdAsync(request.ManufacturerId, cancellationToken)
            ?? throw new NotFoundException(nameof(Manufacturer), request.ManufacturerId);

        if (await _modelRepository.ExistsByNameAsync(request.Name.Trim(), manufacturer.Id, null, cancellationToken))
        {
            throw new ConflictException($"{manufacturer.Name} already has a model named \"{request.Name.Trim()}\".");
        }

        var model = new VehicleModel(request.Id, request.ManufacturerId, request.Name, request.VinNumber);
        await _modelRepository.AddAsync(model, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new VehicleModelDto(
            model.Id,
            model.ManufacturerId,
            manufacturer.Name,
            model.Name,
            model.VinNumber,
            model.CreatedAtUtc,
            model.UpdatedAtUtc);
    }
}

public sealed record UpdateVehicleModelCommand(string Id, string ManufacturerId, string Name, string? VinNumber)
    : IRequest<VehicleModelDto>;

public sealed class UpdateVehicleModelCommandValidator : AbstractValidator<UpdateVehicleModelCommand>
{
    public UpdateVehicleModelCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(VehicleModel.IdMaxLength);
        RuleFor(x => x.ManufacturerId).NotEmpty().MaximumLength(VehicleModel.ManufacturerIdMaxLength);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(VehicleModel.NameMaxLength);
        RuleFor(x => x.VinNumber).MaximumLength(VehicleModel.VinNumberMaxLength);
    }
}

public sealed class UpdateVehicleModelCommandHandler : IRequestHandler<UpdateVehicleModelCommand, VehicleModelDto>
{
    private readonly IVehicleModelRepository _modelRepository;
    private readonly IManufacturerRepository _manufacturerRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateVehicleModelCommandHandler(
        IVehicleModelRepository modelRepository,
        IManufacturerRepository manufacturerRepository,
        IUnitOfWork unitOfWork)
    {
        _modelRepository = modelRepository;
        _manufacturerRepository = manufacturerRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<VehicleModelDto> Handle(UpdateVehicleModelCommand request, CancellationToken cancellationToken)
    {
        var model = await _modelRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(VehicleModel), request.Id);

        var manufacturer = await _manufacturerRepository.GetByIdAsync(request.ManufacturerId, cancellationToken)
            ?? throw new NotFoundException(nameof(Manufacturer), request.ManufacturerId);

        if (await _modelRepository.ExistsByNameAsync(request.Name.Trim(), manufacturer.Id, model.Id, cancellationToken))
        {
            throw new ConflictException($"{manufacturer.Name} already has a model named \"{request.Name.Trim()}\".");
        }

        model.Update(request.ManufacturerId, request.Name, request.VinNumber);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new VehicleModelDto(
            model.Id,
            model.ManufacturerId,
            manufacturer.Name,
            model.Name,
            model.VinNumber,
            model.CreatedAtUtc,
            model.UpdatedAtUtc);
    }
}

public sealed record DeleteVehicleModelCommand(string Id) : IRequest<Unit>;

public sealed class DeleteVehicleModelCommandHandler : IRequestHandler<DeleteVehicleModelCommand, Unit>
{
    private readonly IVehicleModelRepository _modelRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteVehicleModelCommandHandler(IVehicleModelRepository modelRepository, IUnitOfWork unitOfWork)
    {
        _modelRepository = modelRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<Unit> Handle(DeleteVehicleModelCommand request, CancellationToken cancellationToken)
    {
        var model = await _modelRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(VehicleModel), request.Id);

        _modelRepository.Remove(model);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Unit.Value;
    }
}
