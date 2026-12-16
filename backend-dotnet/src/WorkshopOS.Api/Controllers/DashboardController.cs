using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Application.Dashboard.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Route("api/admin/dashboard")]
public class DashboardController : ControllerBase
{
    private readonly IMediator _mediator;

    public DashboardController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet("stats")]
    public async Task<IActionResult> GetStats(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetDashboardStatsQuery(), cancellationToken);
        return Ok(result);
    }
}

