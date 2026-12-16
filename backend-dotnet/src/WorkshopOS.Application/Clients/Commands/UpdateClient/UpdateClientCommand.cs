using FluentValidation;
using MediatR;
using WorkshopOS.Application.Clients.Commands.CreateClient;
using WorkshopOS.Application.Clients.DTOs;
using WorkshopOS.Application.Clients.Mappings;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Clients.ValueObjects;

namespace WorkshopOS.Application.Clients.Commands.UpdateClient;

/// <summary>
/// Replaces a client's profile information and — when a vehicles list is
/// supplied — synchronises the vehicle collection with it (upsert by id,
/// remove the ones that are gone), matching the Client Info form's save
/// semantics. A null vehicles list leaves the vehicles untouched.
/// </summary>
public sealed record UpdateClientCommand(
    Guid Id,
    string Name,
    string Phone,
    string? Email,
    string Country,
    string? City,
    string? Address,
    string? Notes,
    IReadOnlyList<VehicleInputDto>? Vehicles) : IRequest<ClientDto>;

public sealed class UpdateClientCommandValidator : AbstractValidator<UpdateClientCommand>
{
    public UpdateClientCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();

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

public sealed class UpdateClientCommandHandler : IRequestHandler<UpdateClientCommand, ClientDto>
{
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateClientCommandHandler(IClientRepository clientRepository, IUnitOfWork unitOfWork)
    {
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ClientDto> Handle(UpdateClientCommand command, CancellationToken cancellationToken)
    {
        var client = await _clientRepository.GetByIdAsync(command.Id, cancellationToken)
                     ?? throw new NotFoundException(nameof(Client), command.Id);

        var email = (command.Email ?? string.Empty).Trim();
        if (email.Length > 0 && await _clientRepository.EmailExistsAsync(email, command.Id, cancellationToken))
        {
            throw new ConflictException($"A client with the email \"{email}\" already exists.");
        }

        if (command.Vehicles is not null)
        {
            VehicleCollectionSync.EnsureNoDuplicateVins(command.Vehicles);

            // Every vehicle currently owned by the client is being replaced
            // or removed by this submission, so their VINs may be re-assigned
            // freely between each other. Conflicts with OTHER clients'
            // vehicles are still rejected.
            var replacedVehicleIds = client.Vehicles.Select(v => v.Id).ToList();

            await VehicleCollectionSync.EnsureVinsAreFreeAsync(
                _clientRepository, command.Vehicles, replacedVehicleIds, cancellationToken);
        }

        client.UpdateDetails(
            command.Name,
            command.Phone,
            email.Length == 0 ? null : EmailAddress.Create(email),
            command.Country,
            command.City,
            command.Address,
            command.Notes);

        if (command.Vehicles is not null)
        {
            VehicleCollectionSync.Sync(client, command.Vehicles);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return client.ToDto();
    }
}
