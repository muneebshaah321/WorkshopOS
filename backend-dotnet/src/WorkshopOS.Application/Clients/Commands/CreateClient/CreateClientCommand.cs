using FluentValidation;
using MediatR;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Clients.ValueObjects;

namespace WorkshopOS.Application.Clients.Commands.CreateClient;

/// <summary>
/// Creates a new client with its profile and (optionally) the vehicles
/// submitted by the Client Info form. Returns the created client.
/// </summary>
public sealed record CreateClientCommand(
    string Name,
    string Phone,
    string? Email,
    string Country,
    string? City,
    string? Address,
    string? Notes,
    IReadOnlyList<VehicleInputDto>? Vehicles) : IRequest<ClientDto>;

public sealed class CreateClientCommandValidator : AbstractValidator<CreateClientCommand>
{
    public CreateClientCommandValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Name is required.")
            .MinimumLength(Client.NameMinLength).WithMessage($"Name must be at least {Client.NameMinLength} characters.")
            .MaximumLength(Client.NameMaxLength);

        RuleFor(x => x.Phone)
            .NotEmpty().WithMessage("Phone number is required.")
            .MaximumLength(Client.PhoneMaxLength)
            .Matches(@"^\+\d{1,4}[\s\d\-()]{6,20}$")
            .WithMessage("Phone must be saved in international format, like +92 3001234567.");

        RuleFor(x => x.Email)
            .EmailAddress().WithMessage("Enter a valid email address, like name@example.com.")
            .MaximumLength(Client.EmailMaxLength)
            .When(x => !string.IsNullOrWhiteSpace(x.Email));

        RuleFor(x => x.Country)
            .NotEmpty().WithMessage("Country is required.")
            .MaximumLength(Client.CountryMaxLength);

        RuleFor(x => x.City)
            .MaximumLength(Client.CityMaxLength);

        RuleFor(x => x.Address)
            .MaximumLength(Client.AddressMaxLength);

        RuleFor(x => x.Notes)
            .MaximumLength(Client.NotesMaxLength);

        RuleForEach(x => x.Vehicles).SetValidator(new VehicleInputDtoValidator());
    }
}

/// <summary>Shared validator for one vehicle as submitted by the form/API.</summary>
public sealed class VehicleInputDtoValidator : AbstractValidator<VehicleInputDto>
{
    public VehicleInputDtoValidator()
    {
        RuleFor(x => x.Make)
            .MaximumLength(Vehicle.MakeMaxLength);

        RuleFor(x => x.Model)
            .MaximumLength(Vehicle.ModelMaxLength);

        RuleFor(x => x.RegistrationNumber)
            .MaximumLength(Vehicle.RegistrationNumberMaxLength);

        // Cascade.Stop so the range check only runs when the format check
        // passed — TryParse still guards the parse below (never int.Parse,
        // which would throw a FormatException instead of returning a 400).
        RuleFor(x => x.Year)
            .Cascade(CascadeMode.Stop)
            .Matches(@"^\d{4}$").WithMessage("Year must be a 4-digit model year.")
            .Must(y => y is null || (int.TryParse(y, out var year) && year >= 1970 && year <= 2030))
            .WithMessage("Year must be between 1970 and 2030.")
            .When(x => !string.IsNullOrWhiteSpace(x.Year));

        RuleFor(x => x.Vin)
            .Matches(@"^[A-Za-z0-9]{1,17}$").WithMessage("VIN may only contain letters and digits (up to 17 characters).")
            .When(x => !string.IsNullOrWhiteSpace(x.Vin));

        RuleFor(x => x.Color)
            .MaximumLength(Vehicle.ColorMaxLength);

        RuleFor(x => x.Mileage)
            .MaximumLength(Vehicle.MileageMaxLength);

        RuleFor(x => x.Transmission)
            .MaximumLength(Vehicle.TransmissionMaxLength);

        RuleFor(x => x.FuelType)
            .MaximumLength(Vehicle.FuelTypeMaxLength);

        RuleFor(x => x.Notes)
            .MaximumLength(Vehicle.NotesMaxLength);

        RuleFor(x => x)
            .Must(v => !string.IsNullOrWhiteSpace(v.RegistrationNumber)
                       || !string.IsNullOrWhiteSpace(v.Make)
                       || !string.IsNullOrWhiteSpace(v.Model))
            .WithMessage("A vehicle needs at least a registration number, a make or a model.");
    }
}

public sealed class CreateClientCommandHandler : IRequestHandler<CreateClientCommand, ClientDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateClientCommandHandler(IClientRepository clientRepository, IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ClientDto> Handle(CreateClientCommand command, CancellationToken cancellationToken)
    {
        var vehicles = command.Vehicles ?? [];
        VehicleCollectionSync.EnsureNoDuplicateVins(vehicles);

        var email = (command.Email ?? string.Empty).Trim();
        if (email.Length > 0 && await _clientRepository.EmailExistsAsync(email, cancellationToken: cancellationToken))
        {
            throw new ConflictException($"A client with the email \"{email}\" already exists.");
        }

        await VehicleCollectionSync.EnsureVinsAreFreeAsync(
            _clientRepository, vehicles, Array.Empty<Guid>(), cancellationToken);

        var client = new Client(
            command.Name,
            command.Phone,
            email.Length == 0 ? null : EmailAddress.Create(email),
            command.Country,
            command.City,
            command.Address,
            command.Notes);

        if (vehicles.Count > 0)
        {
            VehicleCollectionSync.Sync(client, vehicles);
        }

        await _clientRepository.AddAsync(client, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return client.ToDto();
    }
}
