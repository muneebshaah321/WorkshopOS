using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Security;
using WorkshopOS.Application.Common.Exceptions;
using WorkshopOS.Domain.Companies;

namespace WorkshopOS.Api.Controllers;

/// <summary>
/// Read side of subscriptions, backed by the caller's row in the
/// <c>companies</c> table. Changing a subscription is done by a superadmin
/// through <c>PUT /api/admin/companies/{id}/subscription</c>; online purchase
/// (payment provider, vouchers) is not integrated yet and answers 501.
/// </summary>
[ApiController]
[Route("api/subscriptions")]
public class SubscriptionsController : ControllerBase
{
    private const decimal ProPricePerSeatPerMonth = 99m;

    private readonly ICompanyRepository _companies;

    public SubscriptionsController(ICompanyRepository companies)
    {
        _companies = companies;
    }

    [HttpGet("me")]
    public async Task<IActionResult> GetMySubscription(CancellationToken cancellationToken)
    {
        var claims = HttpContext.GetTokenClaims()
            ?? throw new UnauthorizedException("Authentication required.");

        if (string.IsNullOrWhiteSpace(claims.CompanyId))
        {
            throw new NotFoundException(nameof(Company), "(caller has no company)");
        }

        var company = await _companies.GetByIdAsync(claims.CompanyId, cancellationToken)
            ?? throw new NotFoundException(nameof(Company), claims.CompanyId);

        var expiresAt = company.ExpiresAt;
        var remainingMs = expiresAt.HasValue
            ? Math.Max(0L, (long)(expiresAt.Value - DateTime.UtcNow).TotalMilliseconds)
            : 0L;
        var isTrial = string.Equals(company.Plan, "Trial", StringComparison.OrdinalIgnoreCase);

        return Ok(new
        {
            plan = company.Plan,
            status = company.Status,
            type = isTrial ? "trial" : "subscription",
            isTrial,
            expiresAt,
            timeRemainingMs = remainingMs,
            userLimit = company.MaxUsers,
            activeUsers = company.UserCount,
            price = ProPricePerSeatPerMonth,
            currency = "USD",
            companyName = company.Name,
            access = new
            {
                accessType = isTrial ? "trial" : "subscription",
                trialExpiresAt = isTrial ? expiresAt : null,
            },
            subscription = new
            {
                seats = company.MaxUsers,
                status = company.Status,
                expiryDate = expiresAt,
                durationMonths = 12,
            },
            usage = new { seats = company.MaxUsers, usersUsed = company.UserCount },
        });
    }

    [HttpGet("plan")]
    public IActionResult GetPlan()
    {
        return Ok(new
        {
            name = "Pro Garage",
            price = ProPricePerSeatPerMonth,
            pricePerUser = ProPricePerSeatPerMonth,
            currency = "USD",
            interval = "month",
            features = new[]
            {
                "Unlimited Clients & Registered Vehicles",
                "Smart Inventory & Stock Movement Alerts",
                "Full Repair & Work Order Management",
                "Invoicing & Estimates",
                "Multi-Technician Time Tracking",
                "Vehicle Gate Passes & Exits",
                "Priority Support",
            },
        });
    }

    [HttpPost("purchase")]
    [HttpPost("activate")]
    [HttpPost("activate-otp")]
    [HttpPost("redeem")]
    [HttpPost("verify/send-code")]
    [HttpPost("verify/confirm-code")]
    public IActionResult PurchaseNotAvailable()
    {
        return StatusCode(StatusCodes.Status501NotImplemented, new ProblemDetails
        {
            Status = StatusCodes.Status501NotImplemented,
            Title = "Online purchase is not available.",
            Detail = "No payment provider or voucher system is integrated. A superadmin can change a company's plan with " +
                     "PUT /api/admin/companies/{id}/subscription.",
            Instance = Request.Path,
        });
    }
}
