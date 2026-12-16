using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Auth.Commands;
using WorkshopOS.Application.Auth.DTOs;
using WorkshopOS.Api.Security;
using WorkshopOS.Application.Auth.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/auth")]
[Route("api/admin/auth")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    private readonly IMediator _mediator;

    public AuthController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var email = Require(request.Email, "Email");
        var password = Require(request.Password, "Password");

        var result = await _mediator.Send(new LoginCommand(email, password), cancellationToken);
        return Ok(result);
    }

    [HttpPost("signup/send-code")]
    public async Task<IActionResult> SendSignupCode(
        [FromBody] SendCodeRequest request,
        CancellationToken cancellationToken)
    {
        var email = Require(request.Email, "Email");
        var msg = await _mediator.Send(new SendSignupCodeCommand(email), cancellationToken);
        return Ok(new { message = msg });
    }

    [HttpPost("signup/confirm-code")]
    public async Task<ActionResult<VerificationResponseDto>> ConfirmSignupCode(
        [FromBody] ConfirmCodeRequest request,
        CancellationToken cancellationToken)
    {
        var email = Require(request.Email, "Email");
        var code = Require(request.Code, "Code");
        var result = await _mediator.Send(new ConfirmSignupCodeCommand(email, code), cancellationToken);
        return Ok(result);
    }

    [HttpPost("signup")]
    public async Task<ActionResult<AuthResponseDto>> Signup(
        [FromBody] SignupRequest request,
        CancellationToken cancellationToken)
    {
        var name = Require(request.Name, "Name");
        var email = Require(request.Email, "Email");
        var password = Require(request.Password, "Password");

        var result = await _mediator.Send(
            new SignupCommand(name, email, password, request.CompanyName, request.Phone, request.VerificationToken),
            cancellationToken);
        return Ok(result);
    }

    [HttpPost("forgot-password/send-code")]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> SendForgotPasswordCode(
        [FromBody] SendCodeRequest request,
        CancellationToken cancellationToken)
    {
        var email = Require(request.Email, "Email");
        var msg = await _mediator.Send(new SendForgotPasswordCodeCommand(email), cancellationToken);
        return Ok(new { message = msg });
    }

    [HttpPost("forgot-password/confirm-code")]
    public async Task<ActionResult<VerificationResponseDto>> ConfirmForgotPasswordCode(
        [FromBody] ConfirmCodeRequest request,
        CancellationToken cancellationToken)
    {
        var email = Require(request.Email, "Email");
        var code = Require(request.Code, "Code");
        var result = await _mediator.Send(new ConfirmForgotPasswordCodeCommand(email, code), cancellationToken);
        return Ok(result);
    }

    [HttpPost("forgot-password/reset")]
    [HttpPost("reset-password")]
    public async Task<ActionResult<AuthResponseDto>> ResetPassword(
        [FromBody] ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var email = Require(request.Email, "Email");
        var password = Require(request.NewPassword ?? request.Password, "New password");

        var result = await _mediator.Send(
            new ResetPasswordCommand(email, password, request.VerificationToken),
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("me")]
    public async Task<ActionResult<UserSummaryDto>> GetMe(CancellationToken cancellationToken)
    {
        var claims = HttpContext.GetTokenClaims()
            ?? throw new Application.Common.Exceptions.UnauthorizedException("Authentication required.");

        var result = await _mediator.Send(new GetMeQuery(claims.UserId, claims.Email), cancellationToken);
        return Ok(result);
    }

    private static string Require(string? value, string field)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ValidationException($"{field} is required.");
        }

        return value;
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        return Ok(new { success = true, message = "Logged out." });
    }
}

