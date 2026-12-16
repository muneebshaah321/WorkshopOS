using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Companies.DTOs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Companies;

namespace WorkshopOS.Application.Companies.Commands;

public sealed record UpdateCompanySubscriptionCommand(
    string CompanyId,
    string Plan,
    string Status,
    DateTime? ExpiresAt,
    int MaxUsers) : IRequest<CompanyDto>;

public sealed class UpdateCompanySubscriptionCommandHandler : IRequestHandler<UpdateCompanySubscriptionCommand, CompanyDto>
{
    private readonly ICompanyRepository _companyRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateCompanySubscriptionCommandHandler(ICompanyRepository companyRepository, IUnitOfWork unitOfWork)
    {
        _companyRepository = companyRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<CompanyDto> Handle(UpdateCompanySubscriptionCommand request, CancellationToken cancellationToken)
    {
        var company = await _companyRepository.GetByIdAsync(request.CompanyId, cancellationToken)
            ?? throw new NotFoundException(nameof(Company), request.CompanyId);

        company.UpdateSubscription(request.Plan, request.Status, request.ExpiresAt, request.MaxUsers);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var sub = new CompanySubscriptionDto(company.Status, company.Plan, company.ExpiresAt, company.MaxUsers);
        return new CompanyDto(
            company.Id, company.Id, company.Name, company.WorkshopName, company.Email, company.Phone,
            company.Address, company.City, company.Country, company.Status, company.Plan,
            company.UserCount, company.OwnerName, company.OwnerEmail, sub, company.CreatedAtUtc, company.UpdatedAtUtc);
    }
}

