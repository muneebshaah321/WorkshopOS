using FluentValidation;
using MediatR;
using WorkshopOS.Application.Clients.Commands.CreateClient;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Commands.UpdateVehicle;

/// <summary>
/// Replaces the details of one vehicle belonging to the given client.
/// </summary>
public sealed record UpdateVehicleCommand(
    Guid ClientId,
    Guid VehicleId,
    string? Make,
    string? Model,
    string? Year,
    string? RegistrationNumber,
    string? Vin,
    string? Color,
    string? Mileage,
    string? Transmission,
    string? FuelType,
    string? Notes) : IRequest<VehicleDto>;

public sealed class UpdateVehicleCommandValidator : AbstractValidator<UpdateVehicleCommand>
{
    public UpdateVehicleCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty();
        RuleFor(x => x.VehicleId).NotEmpty();

        // Reuse the shared vehicle rules by projecting the flat command onto
        // the same input DTO the form endpoints validate.
        RuleFor(x => new VehicleInputDto(
                x.VehicleId,
                x.Make,
                x.Model,
                x.Year,
                x.RegistrationNumber,
                x.Vin,
                x.Color,
                x.Mileage,
                x.Transmission,
                x.FuelType,
                x.Notes))
            .SetValidator(new VehicleInputDtoValidator());
    }
}

public sealed class UpdateVehicleCommandHandler : IRequestHandler<UpdateVehicleCommand, VehicleDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateVehicleCommandHandler(IClientRepository clientRepository, IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<VehicleDto> Handle(UpdateVehicleCommand command, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(command.ClientId, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), command.ClientId);

        var vin = (command.Vin ?? string.Empty).Trim().ToUpperInvariant();
        if (vin.Length > 0 && await _clientRepository.VinExistsAsync(vin, command.VehicleId, cancellationToken))
        {
            throw new ConflictException($"A vehicle with the VIN \"{vin}\" is already registered.");
        }

        var vehicle = client.UpdateVehicle(
            command.VehicleId,
            command.Make,
            command.Model,
            command.Year,
            command.RegistrationNumber,
            vin,
            command.Color,
            command.Mileage,
            command.Transmission,
            command.FuelType,
            command.Notes);

        if (vehicle is null)
        {
            throw new NotFoundException(nameof(Vehicle), command.VehicleId);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return vehicle.ToDto();
    }
}
