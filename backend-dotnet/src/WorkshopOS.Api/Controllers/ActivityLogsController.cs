using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Application.ActivityLogs.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/activity-logs")]
[Route("api/admin/activity-logs")]
public class ActivityLogsController : ControllerBase
{
    private readonly IMediator _mediator;

    public ActivityLogsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetActivityLogsQuery(search, page, pageSize), cancellationToken);

        return Ok(new
        {
            logs = result.Items,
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
}

