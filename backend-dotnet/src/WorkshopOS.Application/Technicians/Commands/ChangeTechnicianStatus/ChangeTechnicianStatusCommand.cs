using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Technicians;

namespace WorkshopOS.Application.Technicians.Commands.ChangeTechnicianStatus;

/// <summary>
/// Retires or reactivates a technician without opening the edit form.
/// Retiring hides them from the assignment pickers while keeping every past
/// job readable — the workshop's usual "he left but his jobs are still here".
/// </summary>
public sealed record ChangeTechnicianStatusCommand(string Id, string Status) : IRequest<TechnicianDto>;

public sealed class ChangeTechnicianStatusCommandValidator : AbstractValidator<ChangeTechnicianStatusCommand>
{
    public ChangeTechnicianStatusCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty();
        RuleFor(x => x.Status)
            .Must(status => TechnicianStatusMapper.TryFromLabel(status, out _))
            .WithMessage("Status must be one of: active, inactive.");
    }
}

public sealed class ChangeTechnicianStatusCommandHandler : IRequestHandler<ChangeTechnicianStatusCommand, TechnicianDto>
{
    private readonly ITechnicianRepository _technicianRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ChangeTechnicianStatusCommandHandler(ITechnicianRepository technicianRepository, IUnitOfWork unitOfWork)
    {
        _technicianRepository = technicianRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<TechnicianDto> Handle(ChangeTechnicianStatusCommand command, CancellationToken cancellationToken)
    {
        var technician = await _technicianRepository.GetByIdAsync(command.Id, cancellationToken)
            ?? throw new NotFoundException("Technician", command.Id);

        technician.ChangeStatus(command.Status);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return technician.ToDto();
    }
}
