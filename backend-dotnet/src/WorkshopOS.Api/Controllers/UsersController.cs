using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Users.Commands;
using WorkshopOS.Application.Users.DTOs;
using WorkshopOS.Application.Users.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/users")]
[Route("api/admin/users")]
public class UsersController : ControllerBase
{
    private readonly IMediator _mediator;

    public UsersController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] string? status,
        [FromQuery] string? companyId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetUsersQuery(search, role, status, companyId, page, pageSize), cancellationToken);

        return Ok(new
        {
            users = result.Items,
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
    public async Task<ActionResult<UserDto>> GetById(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetUserByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(
        [FromBody] CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CreateUserCommand(
            Id: request.Id,
            Name: request.Name,
            Email: request.Email,
            Password: request.Password,
            Role: request.Role,
            Phone: request.Phone,
            Status: request.Status,
            CompanyId: request.CompanyId,
            CompanyName: request.CompanyName,
            Permissions: request.Permissions,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<UserDto>> Update(
        string id,
        [FromBody] UpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdateUserCommand(
            Id: id,
            Name: request.Name,
            Phone: request.Phone,
            Role: request.Role,
            Status: request.Status,
            CompanyId: request.CompanyId,
            CompanyName: request.CompanyName,
            Permissions: request.Permissions);

        var result = await _mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpPut("{id}/role")]
    public async Task<ActionResult<UserDto>> UpdateRole(
        string id,
        [FromBody] UpdateUserRoleRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateUserRoleCommand(id, request.Role), cancellationToken);
        return Ok(result);
    }

    [HttpPut("{id}/status")]
    public async Task<ActionResult<UserDto>> UpdateStatus(
        string id,
        [FromBody] UpdateUserStatusRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateUserStatusCommand(id, request.Status), cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        await _mediator.Send(new DeleteUserCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

