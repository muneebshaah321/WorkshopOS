using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Companies.DTOs;
using WorkshopOS.Domain.Companies;

namespace WorkshopOS.Application.Companies.Queries;

public sealed record GetCompaniesQuery(
    string? Search,
    string? Plan,
    string? Status,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<CompanyDto>>;

public sealed class GetCompaniesQueryHandler : IRequestHandler<GetCompaniesQuery, PagedResult<CompanyDto>>
{
    private readonly ICompanyRepository _companyRepository;

    public GetCompaniesQueryHandler(ICompanyRepository companyRepository)
    {
        _companyRepository = companyRepository;
    }

    public async Task<PagedResult<CompanyDto>> Handle(GetCompaniesQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _companyRepository.GetPagedAsync(
            request.Search, request.Plan, request.Status, request.Page, request.PageSize, cancellationToken);

        var dtos = items.Select(c => new CompanyDto(
            c.Id, c.Id, c.Name, c.WorkshopName, c.Email, c.Phone, c.Address, c.City, c.Country,
            c.Status, c.Plan, c.UserCount, c.OwnerName, c.OwnerEmail,
            new CompanySubscriptionDto(c.Status, c.Plan, c.ExpiresAt, c.MaxUsers),
            c.CreatedAtUtc, c.UpdatedAtUtc)).ToList();

        return new PagedResult<CompanyDto>(dtos, request.Page, request.PageSize, total);
    }
}

public sealed record GetCompanyByIdQuery(string Id) : IRequest<CompanyDto>;

public sealed class GetCompanyByIdQueryHandler : IRequestHandler<GetCompanyByIdQuery, CompanyDto>
{
    private readonly ICompanyRepository _companyRepository;

    public GetCompanyByIdQueryHandler(ICompanyRepository companyRepository)
    {
        _companyRepository = companyRepository;
    }

    public async Task<CompanyDto> Handle(GetCompanyByIdQuery request, CancellationToken cancellationToken)
    {
        var c = await _companyRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(Company), request.Id);

        return new CompanyDto(
            c.Id, c.Id, c.Name, c.WorkshopName, c.Email, c.Phone, c.Address, c.City, c.Country,
            c.Status, c.Plan, c.UserCount, c.OwnerName, c.OwnerEmail,
            new CompanySubscriptionDto(c.Status, c.Plan, c.ExpiresAt, c.MaxUsers),
            c.CreatedAtUtc, c.UpdatedAtUtc);
    }
}

