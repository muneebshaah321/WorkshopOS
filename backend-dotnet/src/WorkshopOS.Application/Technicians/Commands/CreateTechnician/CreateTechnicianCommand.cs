using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Technicians;

namespace WorkshopOS.Application.Technicians.Commands.CreateTechnician;

/// <summary>
/// Adds a technician to the workshop roster. The id is optional: importing
/// legacy records passes their original key ("emp_1") so every existing
/// appointment, work order and time entry keeps pointing at the right person.
/// </summary>
public sealed record CreateTechnicianCommand(
    string? Id,
    string Name,
    string? Email,
    string Phone,
    string? Designation,
    string? Speciality,
    bool? IsHourlyPaid,
    decimal HourlyRate,
    string? Status,
    DateOnly? JoinedDate) : IRequest<TechnicianDto>;

public sealed class CreateTechnicianCommandValidator : AbstractValidator<CreateTechnicianCommand>
{
    public CreateTechnicianCommandValidator()
    {
        RuleFor(x => x.Id).MaximumLength(Technician.IdMaxLength);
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

public sealed class CreateTechnicianCommandHandler : IRequestHandler<CreateTechnicianCommand, TechnicianDto>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateTechnicianCommandHandler(ITechnicianRepository technicianRepository, IUnitOfWork unitOfWork)
    {
        _technicianRepository = technicianRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<TechnicianDto> Handle(CreateTechnicianCommand command, CancellationToken cancellationToken)
    {
        var requestedId = RecordIds.Normalize(command.Id);

        var existing = await _technicianRepository.GetByIdAsync(requestedId, cancellationToken);
        if (existing is not null)
        {
            throw new ConflictException($"A technician with id \"{requestedId}\" already exists.");
        }

        var technician = new Domain.Technicians.Technician(
            requestedId,
            command.Name,
            command.Email,
            command.Phone,
            command.Designation,
            command.Speciality,
            command.IsHourlyPaid ?? false,
            command.HourlyRate,
            command.Status,
            command.JoinedDate);

        await _technicianRepository.AddAsync(technician, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return technician.ToDto();
    }
}
