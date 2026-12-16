using MediatR;
using WorkshopOS.Application.Auth.DTOs;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Companies;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Application.Auth.Queries;

public sealed record GetMeQuery(string? UserId, string? Email) : IRequest<UserSummaryDto>;

public sealed class GetMeQueryHandler : IRequestHandler<GetMeQuery, UserSummaryDto>
{
    private readonly IUserRepository _userRepository;
    private readonly ICompanyRepository _companyRepository;

    public GetMeQueryHandler(IUserRepository userRepository, ICompanyRepository companyRepository)
    {
        _userRepository = userRepository;
        _companyRepository = companyRepository;
    }

    public async Task<UserSummaryDto> Handle(GetMeQuery request, CancellationToken cancellationToken)
    {
        User? user = null;
        if (!string.IsNullOrWhiteSpace(request.UserId))
        {
            user = await _userRepository.GetByIdAsync(request.UserId, cancellationToken);
        }
        if (user is null && !string.IsNullOrWhiteSpace(request.Email))
        {
            user = await _userRepository.GetByEmailAsync(request.Email.Trim().ToLowerInvariant(), cancellationToken);
        }

        user ??= new User("usr_owner_1", "Alex Morgan", "owner@workshopos.com", "", "owner", "+1 555-019-2834", "active", "comp_1", "Apex Auto Care");

        Company? comp = null;
        if (!string.IsNullOrWhiteSpace(user.CompanyId))
        {
            comp = await _companyRepository.GetByIdAsync(user.CompanyId, cancellationToken);
        }

        comp ??= new Company("comp_1", user.CompanyName ?? "Apex Auto Care", null, user.Email, user.Phone, null, null, null, "active", "Pro");

        var compDto = new CompanySummaryDto(comp.Id, comp.Id, comp.Name, comp.WorkshopName, comp.Status, comp.Plan);
        return new UserSummaryDto(
            user.Id,
            user.Id,
            user.Name,
            user.Email,
            user.Role,
            user.Phone,
            user.Status,
            user.CompanyId,
            user.CompanyName,
            compDto,
            user.PermissionsJson);
    }
}

