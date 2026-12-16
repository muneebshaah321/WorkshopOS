using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Packages.DTOs;
using WorkshopOS.Application.Products.DTOs;
using WorkshopOS.Application.Products.Mappings;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Packages;
using WorkshopOS.Domain.Products;

namespace WorkshopOS.Application.Packages.Commands;

public sealed record CreatePackageCommand(
    string? Id,
    string Name,
    decimal TotalPrice,
    string? Description,
    IReadOnlyList<string>? Items) : IRequest<PackageDto>;

public sealed class CreatePackageCommandValidator : AbstractValidator<CreatePackageCommand>
{
    public CreatePackageCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Package.NameMaxLength);
        RuleFor(x => x.TotalPrice).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Description).MaximumLength(Package.DescriptionMaxLength);
    }
}

public sealed class CreatePackageCommandHandler : IRequestHandler<CreatePackageCommand, PackageDto>
{
    private readonly IPackageRepository _packageRepository;
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public CreatePackageCommandHandler(
        IPackageRepository packageRepository,
        IProductRepository productRepository,
        IUnitOfWork unitOfWork)
    {
        _packageRepository = packageRepository;
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PackageDto> Handle(CreatePackageCommand request, CancellationToken cancellationToken)
    {
        var package = new Package(request.Id, request.Name, request.TotalPrice, request.Description, request.Items);
        await _packageRepository.AddAsync(package, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var products = (await _productRepository.GetByIdsAsync(package.ItemIds.ToList(), cancellationToken))
            .Select(p => p.ToDto()).ToList();

        return new PackageDto(
            package.Id,
            package.Name,
            package.TotalPrice,
            package.TotalPrice,
            package.Description,
            package.ItemIds,
            products,
            package.CreatedAtUtc,
            package.UpdatedAtUtc);
    }
}

public sealed record UpdatePackageCommand(
    string Id,
    string Name,
    decimal TotalPrice,
    string? Description,
    IReadOnlyList<string>? Items) : IRequest<PackageDto>;

public sealed class UpdatePackageCommandValidator : AbstractValidator<UpdatePackageCommand>
{
    public UpdatePackageCommandValidator()
    {
        RuleFor(x => x.Id).NotEmpty().MaximumLength(Package.IdMaxLength);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(Package.NameMaxLength);
        RuleFor(x => x.TotalPrice).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Description).MaximumLength(Package.DescriptionMaxLength);
    }
}

public sealed class UpdatePackageCommandHandler : IRequestHandler<UpdatePackageCommand, PackageDto>
{
    private readonly IPackageRepository _packageRepository;
    private readonly IProductRepository _productRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdatePackageCommandHandler(
        IPackageRepository packageRepository,
        IProductRepository productRepository,
        IUnitOfWork unitOfWork)
    {
        _packageRepository = packageRepository;
        _productRepository = productRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<PackageDto> Handle(UpdatePackageCommand request, CancellationToken cancellationToken)
    {
        var package = await _packageRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Package), request.Id);

        package.Update(request.Name, request.TotalPrice, request.Description, request.Items);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var products = (await _productRepository.GetByIdsAsync(package.ItemIds.ToList(), cancellationToken))
            .Select(p => p.ToDto()).ToList();

        return new PackageDto(
            package.Id,
            package.Name,
            package.TotalPrice,
            package.TotalPrice,
            package.Description,
            package.ItemIds,
            products,
            package.CreatedAtUtc,
            package.UpdatedAtUtc);
    }
}

public sealed record DeletePackageCommand(string Id) : IRequest<Unit>;

public sealed class DeletePackageCommandHandler : IRequestHandler<DeletePackageCommand, Unit>
{
    private readonly IPackageRepository _packageRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeletePackageCommandHandler(IPackageRepository packageRepository, IUnitOfWork unitOfWork)
    {
        _packageRepository = packageRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<Unit> Handle(DeletePackageCommand request, CancellationToken cancellationToken)
    {
        var package = await _packageRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Package), request.Id);

        _packageRepository.Remove(package);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return Unit.Value;
    }
}

