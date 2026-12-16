using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Companies.Commands;
using WorkshopOS.Application.Companies.DTOs;
using WorkshopOS.Application.Companies.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/companies")]
[Route("api/admin/companies")]
public class CompaniesController : ControllerBase
{
    private readonly IMediator _mediator;

    public CompaniesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? plan,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetCompaniesQuery(search, plan, status, page, pageSize), cancellationToken);

        return Ok(new
        {
            companies = result.Items,
            items = result.Items,
            data = result.Items,
            total = result.TotalCount,
            pagination = new
            {
                page = result.Page,
                pages = result.TotalPages,
                total = result.TotalCount,
                limit = result.PageSize
            }
        });
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<CompanyDto>> GetById(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetCompanyByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPut("{id}/subscription")]
    public async Task<ActionResult<CompanyDto>> UpdateSubscription(
        string id,
        [FromBody] UpdateCompanySubscriptionRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdateCompanySubscriptionCommand(
            CompanyId: id,
            Plan: request.Plan ?? "Pro",
            Status: request.Status ?? "active",
            ExpiresAt: request.ExpiresAt ?? DateTime.UtcNow.AddYears(1),
            MaxUsers: request.MaxUsers ?? 15);

        var result = await _mediator.Send(command, cancellationToken);
        return Ok(result);
    }
}

