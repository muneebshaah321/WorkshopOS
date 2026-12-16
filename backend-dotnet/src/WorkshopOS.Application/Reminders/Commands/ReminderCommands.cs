using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Reminders.DTOs;
using WorkshopOS.Application.Reminders.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Reminders;

namespace WorkshopOS.Application.Reminders.Commands;

public sealed record CreateServiceReminderCommand(
    string? Id,
    string ClientId,
    string? ClientName,
    string VehicleId,
    string? VehicleName,
    string? Type,
    string? CustomLabel,
    DateTime DueDate,
    string? NotificationMethod,
    string? Notes,
    string? Status,
    bool IsDemo = false) : IRequest<ServiceReminderDto>;

public sealed class CreateServiceReminderCommandValidator : AbstractValidator<CreateServiceReminderCommand>
{
    public CreateServiceReminderCommandValidator()
    {
        RuleFor(x => x.ClientId).NotEmpty().MaximumLength(ServiceReminder.ClientIdMaxLength);
        RuleFor(x => x.VehicleId).NotEmpty().MaximumLength(ServiceReminder.VehicleIdMaxLength);
        RuleFor(x => x.DueDate).NotEmpty();
    }
}

public sealed class CreateServiceReminderCommandHandler : IRequestHandler<CreateServiceReminderCommand, ServiceReminderDto>
{
    private readonly IServiceReminderRepository _reminderRepository;
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateServiceReminderCommandHandler(
        IServiceReminderRepository reminderRepository,
        IClientRepository clientRepository,
        IUnitOfWork unitOfWork)
    {
        _reminderRepository = reminderRepository;
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ServiceReminderDto> Handle(CreateServiceReminderCommand request, CancellationToken cancellationToken)
    {
        var clientName = request.ClientName;
        var vehicleName = request.VehicleName;

        if ((string.IsNullOrWhiteSpace(clientName) || string.IsNullOrWhiteSpace(vehicleName))
            && Guid.TryParse(request.ClientId, out var clientGuid))
        {
            var client = await _clientRepository.GetByIdAsync(clientGuid, cancellationToken);
            if (client is not null)
            {
                clientName ??= client.Name;
                Guid.TryParse(request.VehicleId, out var vehGuid);
                var veh = client.Vehicles.FirstOrDefault(v => v.Id == vehGuid || v.RegistrationNumber == request.VehicleId);
                if (veh is not null && string.IsNullOrWhiteSpace(vehicleName))
                {
                    vehicleName = $"{veh.RegistrationNumber} ({veh.Make} {veh.Model})".Trim();
                }
            }
        }

        var reminder = new ServiceReminder(
            id: request.Id,
            clientId: request.ClientId,
            clientName: clientName,
            vehicleId: request.VehicleId,
            vehicleName: vehicleName,
            type: request.Type,
            customLabel: request.CustomLabel,
            dueDate: request.DueDate,
            notificationMethod: request.NotificationMethod,
            notes: request.Notes,
            status: request.Status,
            isDemo: request.IsDemo);

        await _reminderRepository.AddAsync(reminder, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return reminder.ToDto();
    }
}

public sealed record UpdateServiceReminderCommand(
    string Id,
    string ClientId,
    string? ClientName,
    string VehicleId,
    string? VehicleName,
    string? Type,
    string? CustomLabel,
    DateTime DueDate,
    string? NotificationMethod,
    string? Notes,
    string? Status,
    bool IsDemo = false) : IRequest<ServiceReminderDto>;

public sealed class UpdateServiceReminderCommandHandler : IRequestHandler<UpdateServiceReminderCommand, ServiceReminderDto>
{
    private readonly IServiceReminderRepository _reminderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateServiceReminderCommandHandler(
        IServiceReminderRepository reminderRepository,
        IUnitOfWork unitOfWork)
    {
        _reminderRepository = reminderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<ServiceReminderDto> Handle(UpdateServiceReminderCommand request, CancellationToken cancellationToken)
    {
        var reminder = await _reminderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(ServiceReminder), request.Id);

        reminder.Update(
            clientId: request.ClientId,
            clientName: request.ClientName ?? reminder.ClientName,
            vehicleId: request.VehicleId,
            vehicleName: request.VehicleName ?? reminder.VehicleName,
            type: request.Type,
            customLabel: request.CustomLabel,
            dueDate: request.DueDate,
            notificationMethod: request.NotificationMethod,
            notes: request.Notes,
            status: request.Status,
            isDemo: request.IsDemo);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return reminder.ToDto();
    }
}

public sealed record NotifyServiceReminderCommand(string Id) : IRequest<bool>;

public sealed class NotifyServiceReminderCommandHandler : IRequestHandler<NotifyServiceReminderCommand, bool>
{
    private readonly IServiceReminderRepository _reminderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public NotifyServiceReminderCommandHandler(
        IServiceReminderRepository reminderRepository,
        IUnitOfWork unitOfWork)
    {
        _reminderRepository = reminderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<bool> Handle(NotifyServiceReminderCommand request, CancellationToken cancellationToken)
    {
        var reminder = await _reminderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(ServiceReminder), request.Id);

        reminder.RecordNotification(DateTime.UtcNow);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return true;
    }
}

public sealed record DeleteServiceReminderCommand(string Id) : IRequest;

public sealed class DeleteServiceReminderCommandHandler : IRequestHandler<DeleteServiceReminderCommand>
{
    private readonly IServiceReminderRepository _reminderRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteServiceReminderCommandHandler(
        IServiceReminderRepository reminderRepository,
        IUnitOfWork unitOfWork)
    {
        _reminderRepository = reminderRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteServiceReminderCommand request, CancellationToken cancellationToken)
    {
        var reminder = await _reminderRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(ServiceReminder), request.Id);

        _reminderRepository.Remove(reminder);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

