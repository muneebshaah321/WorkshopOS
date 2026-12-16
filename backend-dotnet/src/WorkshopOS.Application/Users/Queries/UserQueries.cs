using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Models;
using WorkshopOS.Application.Users.DTOs;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Application.Users.Queries;

public sealed record GetUsersQuery(
    string? Search,
    string? Role,
    string? Status,
    string? CompanyId,
    int Page = 1,
    int PageSize = 100) : IRequest<PagedResult<UserDto>>;

public sealed class GetUsersQueryHandler : IRequestHandler<GetUsersQuery, PagedResult<UserDto>>
{
    private readonly IUserRepository _userRepository;

    public GetUsersQueryHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<PagedResult<UserDto>> Handle(GetUsersQuery request, CancellationToken cancellationToken)
    {
        var (items, total) = await _userRepository.GetPagedAsync(
            request.Search, request.Role, request.Status, request.CompanyId, request.Page, request.PageSize, cancellationToken);

        var dtos = items.Select(u => new UserDto(
            u.Id, u.Id, u.Name, u.Email, u.Role, u.Phone, u.Status, u.CompanyId, u.CompanyName, u.PermissionsJson, u.CreatedAtUtc, u.UpdatedAtUtc)).ToList();

        return new PagedResult<UserDto>(dtos, request.Page, request.PageSize, total);
    }
}

public sealed record GetUserByIdQuery(string Id) : IRequest<UserDto>;

public sealed class GetUserByIdQueryHandler : IRequestHandler<GetUserByIdQuery, UserDto>
{
    private readonly IUserRepository _userRepository;

    public GetUserByIdQueryHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<UserDto> Handle(GetUserByIdQuery request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.Id);

        return new UserDto(
            user.Id, user.Id, user.Name, user.Email, user.Role, user.Phone, user.Status,
            user.CompanyId, user.CompanyName, user.PermissionsJson, user.CreatedAtUtc, user.UpdatedAtUtc);
    }
}

