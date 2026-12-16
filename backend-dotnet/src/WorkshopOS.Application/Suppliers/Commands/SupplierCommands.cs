using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Suppliers.DTOs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Suppliers;

namespace WorkshopOS.Application.Suppliers.Commands;

public sealed record CreateSupplierCommand(
    string? Id,
    string Name,
    string? Company,
    string? Phone,
    string? Email,
    string? Address,
    string? Notes,
    decimal OutstandingAmount = 0,
    bool IsDemo = false) : IRequest<SupplierDto>;

public sealed class CreateSupplierCommandValidator : AbstractValidator<CreateSupplierCommand>
{
    public CreateSupplierCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Supplier.NameMaxLength);
        RuleFor(x => x.Company).MaximumLength(Supplier.CompanyMaxLength);
        RuleFor(x => x.Phone).MaximumLength(Supplier.PhoneMaxLength);
        RuleFor(x => x.Email).MaximumLength(Supplier.EmailMaxLength);
        RuleFor(x => x.Address).MaximumLength(Supplier.AddressMaxLength);
        RuleFor(x => x.Notes).MaximumLength(Supplier.NotesMaxLength);
    }
}

public sealed class CreateSupplierCommandHandler : IRequestHandler<CreateSupplierCommand, SupplierDto>
{
    private readonly ISupplierRepository _supplierRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreateSupplierCommandHandler(ISupplierRepository supplierRepository, IUnitOfWork unitOfWork)
    {
        _supplierRepository = supplierRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<SupplierDto> Handle(CreateSupplierCommand request, CancellationToken cancellationToken)
    {
        var supplier = new Supplier(
            request.Id,
            request.Name,
            request.Company,
            request.Phone,
            request.Email,
            request.Address,
            request.Notes,
            request.OutstandingAmount,
            request.IsDemo);

        await _supplierRepository.AddAsync(supplier, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new SupplierDto(
            supplier.Id,
            supplier.Name,
            supplier.Company,
            supplier.Phone,
            supplier.Email,
            supplier.Address,
            supplier.Notes,
            supplier.OutstandingAmount,
            supplier.IsDemo,
            supplier.CreatedAtUtc,
            supplier.UpdatedAtUtc);
    }
}

public sealed record UpdateSupplierCommand(
    string Id,
    string Name,
    string? Company,
    string? Phone,
    string? Email,
    string? Address,
    string? Notes,
    decimal OutstandingAmount = 0,
    bool IsDemo = false) : IRequest<SupplierDto>;

public sealed class UpdateSupplierCommandHandler : IRequestHandler<UpdateSupplierCommand, SupplierDto>
{
    private readonly ISupplierRepository _supplierRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateSupplierCommandHandler(ISupplierRepository supplierRepository, IUnitOfWork unitOfWork)
    {
        _supplierRepository = supplierRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<SupplierDto> Handle(UpdateSupplierCommand request, CancellationToken cancellationToken)
    {
        var supplier = await _supplierRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Supplier), request.Id);

        supplier.Update(
            request.Name,
            request.Company,
            request.Phone,
            request.Email,
            request.Address,
            request.Notes,
            request.OutstandingAmount,
            request.IsDemo);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new SupplierDto(
            supplier.Id,
            supplier.Name,
            supplier.Company,
            supplier.Phone,
            supplier.Email,
            supplier.Address,
            supplier.Notes,
            supplier.OutstandingAmount,
            supplier.IsDemo,
            supplier.CreatedAtUtc,
            supplier.UpdatedAtUtc);
    }
}

public sealed record DeleteSupplierCommand(string Id) : IRequest<Unit>;

public sealed class DeleteSupplierCommandHandler : IRequestHandler<DeleteSupplierCommand, Unit>
{
    private readonly ISupplierRepository _supplierRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteSupplierCommandHandler(ISupplierRepository supplierRepository, IUnitOfWork unitOfWork)
    {
        _supplierRepository = supplierRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<Unit> Handle(DeleteSupplierCommand request, CancellationToken cancellationToken)
    {
        var supplier = await _supplierRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Supplier), request.Id);

        _supplierRepository.Remove(supplier);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Unit.Value;
    }
}

