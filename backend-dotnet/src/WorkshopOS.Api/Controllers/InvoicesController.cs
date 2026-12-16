using MediatR;
using Microsoft.AspNetCore.Mvc;
using WorkshopOS.Application.Repairing.DTOs;
using WorkshopOS.Application.Repairing.Queries;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/invoices")]
[Produces("application/json")]
public sealed class InvoicesController : ControllerBase
{
    private readonly ISender _sender;

    public InvoicesController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetInvoices(
        [FromQuery] string? search,
        [FromQuery] string? paymentStatus,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new GetInvoicesQuery(search, paymentStatus, page, pageSize), cancellationToken);

        var flatInvoices = result.Items.Select(r => new
        {
            _id = r.Id,
            id = r.Id,
            repairId = r.Id,
            repairNumber = r.SequenceNumber,
            sequence_number = r.SequenceNumber,
            clientId = r.ClientId,
            clientName = r.ClientName,
            vehicleId = r.VehicleId,
            vehicleName = r.VehicleName,
            invoiceNumber = r.Invoice.InvoiceNumber,
            invoice_number = r.Invoice.InvoiceNumber,
            total_amount = r.Invoice.TotalAmount,
            paid_amount = r.Invoice.PaidAmount,
            payment_method = r.Invoice.PaymentMethod,
            payment_status = r.Invoice.PaymentStatus,
            issued_date = r.Invoice.IssuedDate,
            notes = r.Invoice.Notes,
            payments = r.Invoice.Payments,
            estimateItems = r.EstimateItems,
            jobCard = r.JobCard,
            createdAt = r.CreatedAt,
            updatedAt = r.UpdatedAt
        }).ToList();

        return Ok(new
        {
            invoices = flatInvoices,
            items = flatInvoices,
            data = flatInvoices,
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
    public async Task<IActionResult> GetInvoice(string id, CancellationToken cancellationToken)
    {
        var r = await _sender.Send(new GetRepairingByIdQuery(id), cancellationToken);

        return Ok(new
        {
            _id = r.Id,
            id = r.Id,
            repairId = r.Id,
            repairNumber = r.SequenceNumber,
            sequence_number = r.SequenceNumber,
            clientId = r.ClientId,
            clientName = r.ClientName,
            vehicleId = r.VehicleId,
            vehicleName = r.VehicleName,
            invoiceNumber = r.Invoice.InvoiceNumber,
            invoice_number = r.Invoice.InvoiceNumber,
            total_amount = r.Invoice.TotalAmount,
            paid_amount = r.Invoice.PaidAmount,
            payment_method = r.Invoice.PaymentMethod,
            payment_status = r.Invoice.PaymentStatus,
            issued_date = r.Invoice.IssuedDate,
            notes = r.Invoice.Notes,
            payments = r.Invoice.Payments,
            estimateItems = r.EstimateItems,
            jobCard = r.JobCard,
            createdAt = r.CreatedAt,
            updatedAt = r.UpdatedAt
        });
    }
}

