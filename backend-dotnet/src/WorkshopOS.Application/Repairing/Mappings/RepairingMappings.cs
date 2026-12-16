using WorkshopOS.Application.Repairing.DTOs;
using WorkshopOS.Domain.Repairing;

namespace WorkshopOS.Application.Repairing.Mappings;

public static class RepairingMappings
{
    public static RepairingDto ToDto(this Domain.Repairing.Repairing r)
    {
        var items = r.EstimateItems.Select(i => new RepairEstimateItemDto(
            i.Id, i.ProductId, i.Description, i.Quantity, i.Price, i.TotalPrice)).ToList();

        var jobCard = new JobCardDto(
            r.JobCard.AssignedEmployee,
            r.JobCard.AssignedEmployeeName,
            r.JobCard.LaborHours,
            r.JobCard.LaborRate,
            r.JobCard.LaborCost,
            r.JobCard.Status,
            r.JobCard.Notes);

        var payments = r.Invoice.Payments.Select(p => new PaymentEntryDto(
            p.Amount, p.Method, p.CreditApplied, p.PaidAt)).ToList();

        var invoice = new RepairInvoiceDto(
            r.Invoice.InvoiceNumber,
            r.Invoice.TotalAmount,
            r.Invoice.PaidAmount,
            r.Invoice.PaymentMethod,
            r.Invoice.PaymentStatus,
            r.Invoice.IssuedDate,
            r.Invoice.Notes,
            payments);

        return new RepairingDto(
            r.Id,
            r.SequenceNumber,
            r.ClientId,
            r.VehicleId,
            r.ClientName,
            r.VehicleName,
            r.ReceivingDatetime,
            r.Fault,
            r.Status,
            r.EstimateTotal,
            r.StartDatetime,
            r.CloseDatetime,
            jobCard,
            invoice,
            r.StockDeducted,
            items,
            r.CreatedAtUtc,
            r.UpdatedAtUtc);
    }
}

