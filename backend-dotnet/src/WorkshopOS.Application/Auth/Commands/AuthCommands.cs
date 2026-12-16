using System.Security.Cryptography;
using FluentValidation;
using MediatR;
using WorkshopOS.Application.Auth.DTOs;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Application.Common.Security;
using WorkshopOS.Domain.ActivityLogs;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Companies;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Application.Auth.Commands;

public sealed record LoginCommand(string Email, string Password) : IRequest<AuthResponseDto>;

public sealed class LoginCommandHandler : IRequestHandler<LoginCommand, AuthResponseDto>
{
    private readonly IUserRepository _userRepository;
    private readonly ICompanyRepository _companyRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly IActivityLogRepository _activityLogRepository;
    private readonly IUnitOfWork _unitOfWork;

    private static readonly HashSet<string> BlockedStatuses = new() { "suspended", "inactive", "disabled", "blocked" };

    public LoginCommandHandler(
        IUserRepository userRepository,
        ICompanyRepository companyRepository,
        IPasswordHasher passwordHasher,
        IJwtTokenGenerator jwtTokenGenerator,
        IActivityLogRepository activityLogRepository,
        IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _companyRepository = companyRepository;
        _passwordHasher = passwordHasher;
        _jwtTokenGenerator = jwtTokenGenerator;
        _activityLogRepository = activityLogRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<AuthResponseDto> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var normEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(normEmail, cancellationToken);

        // Same generic message for unknown e-mail and wrong password so the
        // endpoint cannot be used to discover which accounts exist.
        if (user is null
            || string.IsNullOrWhiteSpace(user.PasswordHash)
            || !_passwordHasher.Verify(request.Password, user.PasswordHash))
        {
            throw new UnauthorizedException("Invalid email or password.");
        }

        if (BlockedStatuses.Contains(user.Status.Trim().ToLowerInvariant()))
        {
            throw new UnauthorizedException("This account is not active. Please contact your administrator.");
        }

        Company? comp = null;
        if (!string.IsNullOrWhiteSpace(user.CompanyId))
        {
            comp = await _companyRepository.GetByIdAsync(user.CompanyId, cancellationToken);
        }

        comp ??= new Company("comp_1", user.CompanyName ?? "Apex Auto Care", null, user.Email, user.Phone, null, null, null, "active", "Pro");

        var token = _jwtTokenGenerator.GenerateToken(user);

        var compDto = new CompanySummaryDto(comp.Id, comp.Id, comp.Name, comp.WorkshopName, comp.Status, comp.Plan);
        var userDto = new UserSummaryDto(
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

        await _activityLogRepository.AddAsync(
            new ActivityLog(null, $"{user.Name} ({user.Role})", "USER_LOGIN", $"User {user.Email} signed in."),
            cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new AuthResponseDto(
            Token: token,
            User: userDto,
            Admin: userDto,
            Access: new AccessSummaryDto("subscription", true, comp.ExpiresAt ?? DateTime.UtcNow.AddYears(2)),
            Message: "Login successful");
    }
}

public sealed record SendSignupCodeCommand(string Email) : IRequest<string>;

public sealed class SendSignupCodeCommandHandler : IRequestHandler<SendSignupCodeCommand, string>
{
    private readonly IEmailOtpRepository _otpRepository;
    private readonly IEmailSender _emailSender;
    private readonly IUnitOfWork _unitOfWork;

    public SendSignupCodeCommandHandler(
        IEmailOtpRepository otpRepository,
        IEmailSender emailSender,
        IUnitOfWork unitOfWork)
    {
        _otpRepository = otpRepository;
        _emailSender = emailSender;
        _unitOfWork = unitOfWork;
    }

    public async Task<string> Handle(SendSignupCodeCommand request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var otp = new EmailOtp(null, email, code, "signup", TimeSpan.FromMinutes(15));
        await _otpRepository.AddAsync(otp, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _emailSender.SendAsync(
            email,
            "Your WorkshopOS verification code",
            $"Your verification code is {code}. It expires in 15 minutes. If you did not request it, ignore this e-mail.",
            cancellationToken);

        return "Verification code sent to your email.";
    }
}

public sealed record ConfirmSignupCodeCommand(string Email, string Code) : IRequest<VerificationResponseDto>;

public sealed class ConfirmSignupCodeCommandHandler : IRequestHandler<ConfirmSignupCodeCommand, VerificationResponseDto>
{
    private readonly IEmailOtpRepository _otpRepository;
    private readonly IVerificationTokenService _verificationTokens;
    private readonly IUnitOfWork _unitOfWork;

    public ConfirmSignupCodeCommandHandler(
        IEmailOtpRepository otpRepository,
        IVerificationTokenService verificationTokens,
        IUnitOfWork unitOfWork)
    {
        _otpRepository = otpRepository;
        _verificationTokens = verificationTokens;
        _unitOfWork = unitOfWork;
    }

    public async Task<VerificationResponseDto> Handle(ConfirmSignupCodeCommand request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var otp = await _otpRepository.GetLatestValidOtpAsync(email, "signup", cancellationToken);
        if (otp is null || !otp.IsValid(request.Code))
        {
            throw new UnauthorizedException("Invalid or expired verification code.");
        }

        otp.MarkUsed();
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new VerificationResponseDto(_verificationTokens.Issue(email, "signup"), "Code confirmed successfully.");
    }
}

public sealed record SignupCommand(
    string Name,
    string Email,
    string Password,
    string? CompanyName,
    string? Phone,
    string? VerificationToken) : IRequest<AuthResponseDto>;

public sealed class SignupCommandHandler : IRequestHandler<SignupCommand, AuthResponseDto>
{
    private readonly IUserRepository _userRepository;
    private readonly ICompanyRepository _companyRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly IVerificationTokenService _verificationTokens;
    private readonly IUnitOfWork _unitOfWork;

    public SignupCommandHandler(
        IUserRepository userRepository,
        ICompanyRepository companyRepository,
        IPasswordHasher passwordHasher,
        IJwtTokenGenerator jwtTokenGenerator,
        IVerificationTokenService verificationTokens,
        IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _companyRepository = companyRepository;
        _passwordHasher = passwordHasher;
        _jwtTokenGenerator = jwtTokenGenerator;
        _verificationTokens = verificationTokens;
        _unitOfWork = unitOfWork;
    }

    public async Task<AuthResponseDto> Handle(SignupCommand request, CancellationToken cancellationToken)
    {
        var normEmail = request.Email.Trim().ToLowerInvariant();
        if (!_verificationTokens.IsValid(request.VerificationToken, normEmail, "signup"))
        {
            throw new UnauthorizedException("E-mail verification is required before signing up.");
        }

        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length < 2)
        {
            throw new ValidationException("Name must be at least 2 characters.");
        }

        if (string.IsNullOrEmpty(request.Password) || request.Password.Length < 8)
        {
            throw new ValidationException("Password must be at least 8 characters.");
        }

        var existing = await _userRepository.GetByEmailAsync(normEmail, cancellationToken);
        if (existing is not null)
        {
            throw new ValidationException("A user with this email already exists.");
        }

        var compId = $"comp_{Guid.NewGuid():N}";
        var compName = string.IsNullOrWhiteSpace(request.CompanyName) ? "My Workshop" : request.CompanyName.Trim();
        var company = new Company(
            id: compId,
            name: compName,
            workshopName: compName,
            email: normEmail,
            phone: request.Phone,
            status: "active",
            plan: "Pro",
            userCount: 1,
            maxUsers: 15,
            ownerName: request.Name,
            ownerEmail: normEmail,
            expiresAt: DateTime.UtcNow.AddYears(1));

        await _companyRepository.AddAsync(company, cancellationToken);

        var userId = $"usr_{Guid.NewGuid():N}";
        var hash = _passwordHasher.Hash(request.Password);
        var user = new User(
            id: userId,
            name: request.Name,
            email: normEmail,
            passwordHash: hash,
            role: "owner",
            phone: request.Phone,
            status: "active",
            companyId: company.Id,
            companyName: company.Name);

        await _userRepository.AddAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var token = _jwtTokenGenerator.GenerateToken(user);
        var compDto = new CompanySummaryDto(company.Id, company.Id, company.Name, company.WorkshopName, company.Status, company.Plan);
        var userDto = new UserSummaryDto(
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
            null);

        return new AuthResponseDto(
            Token: token,
            User: userDto,
            Admin: userDto,
            Access: new AccessSummaryDto("subscription", true, company.ExpiresAt),
            Message: "Signup successful.");
    }
}

public sealed record SendForgotPasswordCodeCommand(string Email) : IRequest<string>;

public sealed class SendForgotPasswordCodeCommandHandler : IRequestHandler<SendForgotPasswordCodeCommand, string>
{
    private readonly IEmailOtpRepository _otpRepository;
    private readonly IEmailSender _emailSender;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IUserRepository _userRepository;

    public SendForgotPasswordCodeCommandHandler(
        IEmailOtpRepository otpRepository,
        IEmailSender emailSender,
        IUserRepository userRepository,
        IUnitOfWork unitOfWork)
    {
        _otpRepository = otpRepository;
        _emailSender = emailSender;
        _userRepository = userRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<string> Handle(SendForgotPasswordCodeCommand request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        // Always answer the same way so the endpoint does not reveal which
        // e-mail addresses are registered.
        if (await _userRepository.GetByEmailAsync(email, cancellationToken) is null)
        {
            return "If that e-mail is registered, a verification code has been sent.";
        }

        var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var otp = new EmailOtp(null, email, code, "forgot-password", TimeSpan.FromMinutes(15));
        await _otpRepository.AddAsync(otp, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        await _emailSender.SendAsync(
            email,
            "Your WorkshopOS verification code",
            $"Your verification code is {code}. It expires in 15 minutes. If you did not request it, ignore this e-mail.",
            cancellationToken);

        return "If that e-mail is registered, a verification code has been sent.";
    }
}

public sealed record ConfirmForgotPasswordCodeCommand(string Email, string Code) : IRequest<VerificationResponseDto>;

public sealed class ConfirmForgotPasswordCodeCommandHandler : IRequestHandler<ConfirmForgotPasswordCodeCommand, VerificationResponseDto>
{
    private readonly IEmailOtpRepository _otpRepository;
    private readonly IVerificationTokenService _verificationTokens;
    private readonly IUnitOfWork _unitOfWork;

    public ConfirmForgotPasswordCodeCommandHandler(
        IEmailOtpRepository otpRepository,
        IVerificationTokenService verificationTokens,
        IUnitOfWork unitOfWork)
    {
        _otpRepository = otpRepository;
        _verificationTokens = verificationTokens;
        _unitOfWork = unitOfWork;
    }

    public async Task<VerificationResponseDto> Handle(ConfirmForgotPasswordCodeCommand request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var otp = await _otpRepository.GetLatestValidOtpAsync(email, "forgot-password", cancellationToken);
        if (otp is null || !otp.IsValid(request.Code))
        {
            throw new UnauthorizedException("Invalid or expired verification code.");
        }

        otp.MarkUsed();
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new VerificationResponseDto(_verificationTokens.Issue(email, "forgot-password"), "Code confirmed successfully.");
    }
}

public sealed record ResetPasswordCommand(string Email, string NewPassword, string? VerificationToken) : IRequest<AuthResponseDto>;

public sealed class ResetPasswordCommandHandler : IRequestHandler<ResetPasswordCommand, AuthResponseDto>
{
    private readonly IUserRepository _userRepository;
    private readonly ICompanyRepository _companyRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly IVerificationTokenService _verificationTokens;
    private readonly IUnitOfWork _unitOfWork;

    public ResetPasswordCommandHandler(
        IUserRepository userRepository,
        ICompanyRepository companyRepository,
        IPasswordHasher passwordHasher,
        IJwtTokenGenerator jwtTokenGenerator,
        IVerificationTokenService verificationTokens,
        IUnitOfWork unitOfWork)
    {
        _userRepository = userRepository;
        _companyRepository = companyRepository;
        _passwordHasher = passwordHasher;
        _jwtTokenGenerator = jwtTokenGenerator;
        _verificationTokens = verificationTokens;
        _unitOfWork = unitOfWork;
    }

    public async Task<AuthResponseDto> Handle(ResetPasswordCommand request, CancellationToken cancellationToken)
    {
        var normEmail = request.Email.Trim().ToLowerInvariant();
        if (!_verificationTokens.IsValid(request.VerificationToken, normEmail, "forgot-password"))
        {
            throw new UnauthorizedException("Verification is required before resetting the password.");
        }

        if (string.IsNullOrEmpty(request.NewPassword) || request.NewPassword.Length < 8)
        {
            throw new ValidationException("Password must be at least 8 characters.");
        }

        var user = await _userRepository.GetByEmailAsync(normEmail, cancellationToken)
            ?? throw new NotFoundException(nameof(User), request.Email);

        user.SetPasswordHash(_passwordHasher.Hash(request.NewPassword));
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        Company? comp = null;
        if (!string.IsNullOrWhiteSpace(user.CompanyId))
        {
            comp = await _companyRepository.GetByIdAsync(user.CompanyId, cancellationToken);
        }

        comp ??= new Company("comp_1", user.CompanyName ?? "Apex Auto Care", null, user.Email, user.Phone, null, null, null, "active", "Pro");

        var token = _jwtTokenGenerator.GenerateToken(user);
        var compDto = new CompanySummaryDto(comp.Id, comp.Id, comp.Name, comp.WorkshopName, comp.Status, comp.Plan);
        var userDto = new UserSummaryDto(user.Id, user.Id, user.Name, user.Email, user.Role, user.Phone, user.Status, user.CompanyId, user.CompanyName, compDto, user.PermissionsJson);

        return new AuthResponseDto(
            Token: token,
            User: userDto,
            Admin: userDto,
            Access: new AccessSummaryDto("subscription", true, comp.ExpiresAt),
            Message: "Password reset successful.");
    }
}

