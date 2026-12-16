using FluentValidation;
using MediatR;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Security;
using WorkshopOS.Application.Users.DTOs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Application.Users.Commands;

public sealed record CreateUserCommand(
    string? Id,
    string Name,
    string Email,
    string? Password,
    string? Role,
    string? Phone,
    string? Status,
    string? CompanyId,
    string? CompanyName,
    string? Permissions,
    bool IsDemo = false) : IRequest<UserDto>;

public sealed class CreateUserCommandHandler : IRequestHandler<CreateUserCommand, UserDto>
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IUnitOfWork _unitOfWork;

    public CreateUserCommandHandler(
        IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _unitOfWork = unitOfWork;
    }

    public async Task<UserDto> Handle(CreateUserCommand request, CancellationToken cancellationToken)
    {
        var normEmail = request.Email.Trim().ToLowerInvariant();
        var existing = await _userRepository.GetByEmailAsync(normEmail, cancellationToken);
        if (existing is not null)
        {
            throw new ValidationException("User with this email already exists.");
        }

        var pwd = string.IsNullOrWhiteSpace(request.Password) ? "User123!" : request.Password;
        var hash = _passwordHasher.Hash(pwd);

        var user = new User(
            id: request.Id,
            name: request.Name,
            email: normEmail,
            passwordHash: hash,
            role: request.Role ?? "staff",
            phone: request.Phone,
            status: request.Status ?? "active",
            companyId: request.CompanyId,
            companyName: request.CompanyName,
            permissionsJson: request.Permissions,
            isDemo: request.IsDemo);

        await _userRepository.AddAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new UserDto(
            user.Id, user.Id, user.Name, user.Email, user.Role, user.Phone, user.Status,
            user.CompanyId, user.CompanyName, user.PermissionsJson, user.CreatedAtUtc, user.UpdatedAtUtc);
    }
}

public sealed record UpdateUserCommand(
    string Id,
    string Name,
    string? Phone,
    string? Role,
    string? Status,
    string? CompanyId,
    string? CompanyName,
    string? Permissions) : IRequest<UserDto>;

public sealed class UpdateUserCommandHandler : IRequestHandler<UpdateUserCommand, UserDto>
{
    private readonly IUserRepository _userRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateUserCommandHandler(IUserRepository userRepository, IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<UserDto> Handle(UpdateUserCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.Id);

        user.UpdateProfile(request.Name, request.Phone, request.Role, request.CompanyId, request.CompanyName);
        if (!string.IsNullOrWhiteSpace(request.Status)) user.SetStatus(request.Status);
        if (!string.IsNullOrWhiteSpace(request.Permissions)) user.SetPermissions(request.Permissions);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new UserDto(
            user.Id, user.Id, user.Name, user.Email, user.Role, user.Phone, user.Status,
            user.CompanyId, user.CompanyName, user.PermissionsJson, user.CreatedAtUtc, user.UpdatedAtUtc);
    }
}

public sealed record UpdateUserRoleCommand(string Id, string Role) : IRequest<UserDto>;

public sealed class UpdateUserRoleCommandHandler : IRequestHandler<UpdateUserRoleCommand, UserDto>
{
    private readonly IUserRepository _userRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateUserRoleCommandHandler(IUserRepository userRepository, IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<UserDto> Handle(UpdateUserRoleCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.Id);

        user.SetRole(request.Role);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new UserDto(
            user.Id, user.Id, user.Name, user.Email, user.Role, user.Phone, user.Status,
            user.CompanyId, user.CompanyName, user.PermissionsJson, user.CreatedAtUtc, user.UpdatedAtUtc);
    }
}

public sealed record UpdateUserStatusCommand(string Id, string Status) : IRequest<UserDto>;

public sealed class UpdateUserStatusCommandHandler : IRequestHandler<UpdateUserStatusCommand, UserDto>
{
    private readonly IUserRepository _userRepository;
    private readonly IUnitOfWork _unitOfWork;

    public UpdateUserStatusCommandHandler(IUserRepository userRepository, IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<UserDto> Handle(UpdateUserStatusCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.Id);

        user.SetStatus(request.Status);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new UserDto(
            user.Id, user.Id, user.Name, user.Email, user.Role, user.Phone, user.Status,
            user.CompanyId, user.CompanyName, user.PermissionsJson, user.CreatedAtUtc, user.UpdatedAtUtc);
    }
}

public sealed record DeleteUserCommand(string Id) : IRequest;

public sealed class DeleteUserCommandHandler : IRequestHandler<DeleteUserCommand>
{
    private readonly IUserRepository _userRepository;
    private readonly IUnitOfWork _unitOfWork;

    public DeleteUserCommandHandler(IUserRepository userRepository, IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task Handle(DeleteUserCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.Id);

        _userRepository.Remove(user);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }
}

