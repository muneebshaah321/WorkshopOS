using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.Repairing.Commands;
using WorkshopOS.Application.Repairing.DTOs;
using WorkshopOS.Application.Repairing.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/repairing")]
[Produces("application/json")]
public sealed class RepairingController : ControllerBase
{
    private readonly ISender _sender;

    public RepairingController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetRepairings(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetRepairingsQuery(search, status, page, pageSize), cancellationToken);

        return Ok(new
        {
            repairing = result.Items,
            repairs = result.Items,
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
    public async Task<ActionResult<RepairingDto>> GetRepairing(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GetRepairingByIdQuery(id), cancellationToken));
    }

    [HttpPost]
    public async Task<ActionResult<RepairingDto>> CreateRepairing(
        [FromBody] CreateRepairingRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new CreateRepairingCommand(
            request.Id,
            request.SequenceNumber,
            request.RepairNumber,
            request.Client,
            request.ClientId,
            request.Fleet,
            request.VehicleId,
            request.ClientName,
            request.VehicleName,
            request.ReceivingDatetime,
            request.Fault,
            request.Status,
            request.EstimateItems), cancellationToken);

        return CreatedAtAction(nameof(GetRepairing), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<RepairingDto>> UpdateRepairing(
        string id,
        [FromBody] UpdateRepairingRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _sender.Send(new UpdateRepairingCommand(
            id,
            request.Fault,
            request.Status,
            request.ReceivingDatetime,
            request.ClientName,
            request.VehicleName), cancellationToken);

        return Ok(result);
    }

    [HttpPut("{id}/start")]
    public async Task<ActionResult<RepairingDto>> StartRepairing(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new StartRepairingCommand(id), cancellationToken));
    }

    [HttpPut("{id}/close")]
    public async Task<ActionResult<RepairingDto>> CloseRepairing(string id, CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new CloseRepairingCommand(id), cancellationToken));
    }

    [HttpPut("{id}/estimate")]
    public async Task<ActionResult<RepairingDto>> UpdateEstimate(
        string id,
        [FromBody] UpdateRepairEstimateRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new UpdateEstimateCommand(id, request.Items), cancellationToken));
    }

    [HttpPut("{id}/jobcard")]
    public async Task<ActionResult<RepairingDto>> UpdateJobCard(
        string id,
        [FromBody] UpdateJobCardRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new UpdateJobCardCommand(
            id,
            request.AssignedEmployee,
            request.AssignedEmployeeName,
            request.LaborHours,
            request.LaborRate,
            request.Status,
            request.Notes), cancellationToken));
    }

    [HttpPost("{id}/invoice")]
    public async Task<ActionResult<RepairingDto>> GenerateInvoice(
        string id,
        [FromBody] GenerateInvoiceRequest? request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new GenerateRepairInvoiceCommand(
            id,
            request?.IssuedDate,
            request?.Notes), cancellationToken));
    }

    [HttpPut("{id}/invoice")]
    public async Task<ActionResult<RepairingDto>> UpdateInvoice(
        string id,
        [FromBody] UpdateInvoiceRequest request,
        CancellationToken cancellationToken)
    {
        return Ok(await _sender.Send(new UpdateRepairInvoiceCommand(
            id,
            request.TotalAmount,
            request.PaymentAmount,
            request.PaidAmount,
            request.PaymentMethod,
            request.PaymentStatus,
            request.Notes), cancellationToken));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteRepairing(string id, CancellationToken cancellationToken)
    {
        await _sender.Send(new DeleteRepairingCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}
