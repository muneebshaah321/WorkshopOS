using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Api.Contracts;
using WorkshopOS.Application.VehicleExits.Commands;
using WorkshopOS.Application.VehicleExits.DTOs;
using WorkshopOS.Application.VehicleExits.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/vehicle-exits")]
public class VehicleExitsController : ControllerBase
{
    private readonly IMediator _mediator;

    public VehicleExitsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(new GetVehicleExitsQuery(search, status, page, pageSize), cancellationToken);

        return Ok(new
        {
            vehicleExits = result.Items,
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
    public async Task<ActionResult<VehicleExitDto>> GetById(
        string id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetVehicleExitByIdQuery(id), cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<VehicleExitDto>> Create(
        [FromBody] CreateVehicleExitRequest request,
        CancellationToken cancellationToken)
    {
        var clientId = request.ClientId ?? request.Client ?? string.Empty;
        var vehicleId = request.VehicleId ?? request.Fleet ?? string.Empty;

        var command = new CreateVehicleExitCommand(
            Id: request.Id,
            ClientId: clientId,
            ClientName: request.ClientName,
            VehicleId: vehicleId,
            VehicleName: request.VehicleName,
            Status: request.Status ?? "In Progress",
            RepairsCompleted: request.RepairsCompleted ?? false,
            FinalInspectionDone: request.FinalInspectionDone ?? false,
            CustomerApproval: request.CustomerApproval ?? false,
            InvoiceSettled: request.InvoiceSettled ?? false,
            DocumentsReady: request.DocumentsReady ?? false,
            ReplacedPartsReturned: request.ReplacedPartsReturned ?? false,
            ProblemsReported: request.ProblemsReported ?? false,
            RepairSummaryShared: request.RepairSummaryShared ?? false,
            WarrantyExplained: request.WarrantyExplained ?? false,
            CustomerHandoverConfirmed: request.CustomerHandoverConfirmed ?? false,
            RepairSummary: request.RepairSummary,
            ReportedProblems: request.ReportedProblems,
            WarrantyNotes: request.WarrantyNotes,
            HandoverNotes: request.HandoverNotes,
            Notes: request.Notes,
            ExitDate: request.ExitDate ?? DateTime.UtcNow,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<VehicleExitDto>> Update(
        string id,
        [FromBody] UpdateVehicleExitRequest request,
        CancellationToken cancellationToken)
    {
        var clientId = request.ClientId ?? request.Client ?? string.Empty;
        var vehicleId = request.VehicleId ?? request.Fleet ?? string.Empty;

        var command = new UpdateVehicleExitCommand(
            Id: id,
            ClientId: clientId,
            ClientName: request.ClientName,
            VehicleId: vehicleId,
            VehicleName: request.VehicleName,
            Status: request.Status,
            RepairsCompleted: request.RepairsCompleted ?? false,
            FinalInspectionDone: request.FinalInspectionDone ?? false,
            CustomerApproval: request.CustomerApproval ?? false,
            InvoiceSettled: request.InvoiceSettled ?? false,
            DocumentsReady: request.DocumentsReady ?? false,
            ReplacedPartsReturned: request.ReplacedPartsReturned ?? false,
            ProblemsReported: request.ProblemsReported ?? false,
            RepairSummaryShared: request.RepairSummaryShared ?? false,
            WarrantyExplained: request.WarrantyExplained ?? false,
            CustomerHandoverConfirmed: request.CustomerHandoverConfirmed ?? false,
            RepairSummary: request.RepairSummary,
            ReportedProblems: request.ReportedProblems,
            WarrantyNotes: request.WarrantyNotes,
            HandoverNotes: request.HandoverNotes,
            Notes: request.Notes,
            ExitDate: request.ExitDate,
            IsDemo: request.IsDemo ?? false);

        var result = await _mediator.Send(command, cancellationToken);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
    {
        await _mediator.Send(new DeleteVehicleExitCommand(id), cancellationToken);
        return Ok(new { success = true });
    }
}

