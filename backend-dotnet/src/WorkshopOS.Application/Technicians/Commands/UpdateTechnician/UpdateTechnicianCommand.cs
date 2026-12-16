using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Technicians;

namespace WorkshopOS.Application.Technicians.Commands.UpdateTechnician;

/// <summary>
/// Replaces a technician's profile (the edit form always posts the whole
/// object). The key never changes, and status is not touched here: retiring
/// someone is an explicit action so a profile save cannot do it by accident.
/// </summary>
public sealed record UpdateTechnicianCommand(
    string Id,
    string Name,
    string? Email,
    string Phone,
    string? Designation,
    string? Speciality,
    bool? IsHourlyPaid,
    decimal HourlyRate,
    DateOnly? JoinedDate) : IRequest<TechnicianDto>;

public sealed class UpdateTechnicianCommandValidator : AbstractValidator<UpdateTechnicianCommand>
{
    public UpdateTechnicianCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Technician.IdMaxLength);
        RuleFor(x => x.Name).NotEmpty().WithMessage("Full name is required.")
            .MaximumLength(Technician.NameMaxLength);
        RuleFor(x => x.Phone).NotEmpty().WithMessage("Phone number is required.")
            .MaximumLength(Technician.PhoneMaxLength);
        RuleFor(x => x.Email).EmailAddress().WithMessage("Please enter a valid email address.")
            .MaximumLength(Technician.EmailMaxLength)
            .When(x => !string.IsNullOrWhiteSpace(x.Email));
        RuleFor(x => x.Designation).MaximumLength(Technician.DesignationMaxLength);
        RuleFor(x => x.Speciality).MaximumLength(Technician.SpecialityMaxLength);
        RuleFor(x => x.HourlyRate).GreaterThanOrEqualTo(0m).WithMessage("Please enter a valid hourly rate (0 or greater).");
    }
}

public sealed class UpdateTechnicianCommandHandler : IRequestHandler<UpdateTechnicianCommand, TechnicianDto>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateTechnicianCommandHandler(ITechnicianRepository technicianRepository, IUnitOfWork unitOfWork)
    {
        _technicianRepository = technicianRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<TechnicianDto> Handle(UpdateTechnicianCommand command, CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Technician", command.Id);

        technician.UpdateDetails(
            command.Name,
            command.Email,
            command.Phone,
            command.Designation,
            command.Speciality,
            command.IsHourlyPaid ?? technician.IsHourlyPaid,
            command.HourlyRate,
            command.JoinedDate ?? technician.JoinedDate);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return technician.ToDto();
    }
}
