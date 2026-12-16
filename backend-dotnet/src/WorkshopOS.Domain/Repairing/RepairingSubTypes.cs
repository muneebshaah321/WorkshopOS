using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Repairing;

public sealed class RepairEstimateItem
{
    public string Id { get; private set; } = default!;
    public string? ProductId { get; private set; }
    public string Description { get; private set; } = default!;
    public decimal Quantity { get; private set; }
    public decimal Price { get; private set; }
    public decimal TotalPrice { get; private set; }

    private RepairEstimateItem() { }

    public RepairEstimateItem(string? id, string? productId, string description, decimal quantity, decimal price)
    {
        Id = RecordIds.Normalize(id);
        ProductId = string.IsNullOrWhiteSpace(productId) ? null : productId.Trim();
        Description = Guard.NotNullOrWhiteSpace(description, "Description", 300);
        Quantity = Math.Max(0.01m, quantity);
        Price = Math.Max(0, price);
        TotalPrice = Math.Round(Quantity * Price, 2);
    }
}

public sealed class JobCardDetails
{
    public string? AssignedEmployee { get; private set; }
    public string? AssignedEmployeeName { get; private set; }
    public decimal LaborHours { get; private set; }
    public decimal LaborRate { get; private set; }
    public decimal LaborCost { get; private set; }
    public string Status { get; private set; } = "not_started";
    public string? Notes { get; private set; }

    public JobCardDetails() { }

    public JobCardDetails(
        string? assignedEmployee,
        string? assignedEmployeeName,
        decimal laborHours,
        decimal laborRate,
        string? status,
        string? notes)
    {
        AssignedEmployee = string.IsNullOrWhiteSpace(assignedEmployee) ? null : assignedEmployee.Trim();
        AssignedEmployeeName = string.IsNullOrWhiteSpace(assignedEmployeeName) ? null : assignedEmployeeName.Trim();
        LaborHours = Math.Max(0, laborHours);
        LaborRate = Math.Max(0, laborRate);
        LaborCost = Math.Round(LaborHours * LaborRate, 2);
        Status = string.IsNullOrWhiteSpace(status) ? "not_started" : status.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
    }
}

public sealed class PaymentEntry
{
    public decimal Amount { get; private set; }
    public string Method { get; private set; } = "Cash";
    public decimal CreditApplied { get; private set; }
    public DateTime PaidAt { get; private set; }

    private PaymentEntry() { }

    public PaymentEntry(decimal amount, string? method, decimal creditApplied = 0, DateTime? paidAt = null)
    {
        Amount = Math.Max(0.01m, amount);
        Method = string.IsNullOrWhiteSpace(method) ? "Cash" : method.Trim();
        CreditApplied = Math.Max(0, creditApplied);
        PaidAt = paidAt ?? DateTime.UtcNow;
    }
}

public sealed class RepairInvoiceDetails
{
    public string InvoiceNumber { get; private set; } = "";
    public decimal TotalAmount { get; private set; }
    public decimal PaidAmount { get; private set; }
    public string PaymentMethod { get; private set; } = "Cash";
    public string PaymentStatus { get; private set; } = "unpaid";
    public DateTime? IssuedDate { get; private set; }
    public string? Notes { get; private set; }

    private readonly List<PaymentEntry> _payments = new();
    public IReadOnlyList<PaymentEntry> Payments => _payments.AsReadOnly();

    public RepairInvoiceDetails() { }

    public RepairInvoiceDetails(
        string invoiceNumber,
        decimal totalAmount,
        decimal paidAmount,
        string? paymentMethod,
        string? paymentStatus,
        DateTime? issuedDate,
        string? notes,
        IEnumerable<PaymentEntry>? payments)
    {
        InvoiceNumber = invoiceNumber ?? "";
        TotalAmount = Math.Max(0, totalAmount);
        PaymentMethod = string.IsNullOrWhiteSpace(paymentMethod) ? "Cash" : paymentMethod.Trim();
        IssuedDate = issuedDate;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();

        if (payments is not null)
            _payments.AddRange(payments);

        PaidAmount = Math.Max(paidAmount, _payments.Sum(p => p.Amount));

        if (string.IsNullOrWhiteSpace(paymentStatus))
        {
            if (PaidAmount >= TotalAmount && TotalAmount > 0)
                PaymentStatus = "paid";
            else if (PaidAmount > 0)
                PaymentStatus = "partial";
            else
                PaymentStatus = "unpaid";
        }
        else
        {
            PaymentStatus = paymentStatus.Trim().ToLowerInvariant();
        }
    }

    public void AddPayment(decimal amount, string method, decimal creditApplied)
    {
        _payments.Add(new PaymentEntry(amount, method, creditApplied));
        PaidAmount = _payments.Sum(p => p.Amount);
        PaymentMethod = method;

        if (PaidAmount >= TotalAmount && TotalAmount > 0)
            PaymentStatus = "paid";
        else if (PaidAmount > 0)
            PaymentStatus = "partial";
        else
            PaymentStatus = "unpaid";
    }

    public void Update(decimal totalAmount, string? paymentMethod, string? paymentStatus, string? notes)
    {
        TotalAmount = Math.Max(0, totalAmount);
        if (!string.IsNullOrWhiteSpace(paymentMethod))
            PaymentMethod = paymentMethod.Trim();
        if (!string.IsNullOrWhiteSpace(paymentStatus))
            PaymentStatus = paymentStatus.Trim().ToLowerInvariant();
        if (notes is not null)
            Notes = notes.Trim();
    }
}

