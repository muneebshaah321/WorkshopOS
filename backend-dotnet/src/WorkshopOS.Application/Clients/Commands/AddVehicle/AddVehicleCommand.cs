using FluentValidation;
using MediatR;
using WorkshopOS.Application.Clients.Commands.CreateClient;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Clients.Commands.AddVehicle;

/// <summary>
/// Registers a vehicle against an existing client. The vehicle is created
/// through the Client aggregate root.
/// </summary>
public sealed record AddVehicleCommand(
    Guid ClientId,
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

public sealed class AddVehicleCommandValidator : AbstractValidator<AddVehicleCommand>
{
    public AddVehicleCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty();

        // Reuse the shared vehicle rules by projecting the flat command onto
        // the same input DTO the form endpoints validate.
        RuleFor(x => new VehicleInputDto(
                null,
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

public sealed class AddVehicleCommandHandler : IRequestHandler<AddVehicleCommand, VehicleDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public AddVehicleCommandHandler(IClientRepository clientRepository, IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<VehicleDto> Handle(AddVehicleCommand command, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(command.ClientId, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), command.ClientId);

        var vin = (command.Vin ?? string.Empty).Trim().ToUpperInvariant();
        if (vin.Length > 0 && await _clientRepository.VinExistsAsync(vin, cancellationToken: cancellationToken))
        {
            throw new ConflictException($"A vehicle with the VIN \"{vin}\" is already registered.");
        }

        var vehicle = client.AddVehicle(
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

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return vehicle.ToDto();
    }
}
