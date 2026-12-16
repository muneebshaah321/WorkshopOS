namespace WorkshopOS.Api.Contracts;

public sealed record LoginRequest(
    string? Email,
    string? Password);

public sealed record SendCodeRequest(
    string? Email);

public sealed record ConfirmCodeRequest(
    string? Email,
    string? Code);

public sealed record SignupRequest(
    string? Name,
    string? Email,
    string? Password,
    string? CompanyName,
    string? Phone,
    string? VerificationToken);

public sealed record ResetPasswordRequest(
    string? Email,
    string? Password,
    string? NewPassword,
    string? VerificationToken);

public sealed record CreateUserRequest(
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
    bool? IsDemo);

public sealed record UpdateUserRequest(
    string Name,
    string? Phone,
    string? Role,
    string? Status,
    string? CompanyId,
    string? CompanyName,
    string? Permissions);

public sealed record UpdateUserRoleRequest(
    string Role);

public sealed record UpdateUserStatusRequest(
    string Status);

public sealed record UpdateCompanySubscriptionRequest(
    string? Plan,
    string? Status,
    DateTime? ExpiresAt,
    int? MaxUsers);

