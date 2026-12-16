using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Repairing;

public class Repairing : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int SequenceNumberMaxLength = 40;
    public const int ClientIdMaxLength = 64;
    public const int VehicleIdMaxLength = 64;
    public const int StatusMaxLength = 40;

    private readonly List<RepairEstimateItem> _estimateItems = new();

    public string SequenceNumber { get; private set; } = default!;
    public string ClientId { get; private set; } = default!;
    public string VehicleId { get; private set; } = default!;
    public string? ClientName { get; private set; }
    public string? VehicleName { get; private set; }
    public DateTime ReceivingDatetime { get; private set; }
    public string Fault { get; private set; } = default!;
    public string Status { get; private set; } = "New";
    public decimal EstimateTotal { get; private set; }
    public DateTime? StartDatetime { get; private set; }
    public DateTime? CloseDatetime { get; private set; }
    public JobCardDetails JobCard { get; private set; } = new();
    public RepairInvoiceDetails Invoice { get; private set; } = new();
    public bool StockDeducted { get; private set; }

    public IReadOnlyList<RepairEstimateItem> EstimateItems => _estimateItems.AsReadOnly();

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private List<RepairEstimateItem> PersistedEstimateItems
    {
        get => _estimateItems;
        set
        {
            _estimateItems.Clear();
            if (value is not null)
                _estimateItems.AddRange(value);
        }
    }

    private Repairing() { }

    public Repairing(
        string? id,
        string sequenceNumber,
        string clientId,
        string vehicleId,
        string? clientName,
        string? vehicleName,
        DateTime? receivingDatetime,
        string fault,
        string? status,
        IEnumerable<RepairEstimateItem>? estimateItems,
        JobCardDetails? jobCard,
        RepairInvoiceDetails? invoice)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Repairing id cannot exceed {IdMaxLength} characters.");
        SequenceNumber = Guard.NotNullOrWhiteSpace(sequenceNumber, "Sequence number", SequenceNumberMaxLength);
        ClientId = Guard.NotNullOrWhiteSpace(clientId, "Client", ClientIdMaxLength);
        VehicleId = Guard.NotNullOrWhiteSpace(vehicleId, "Vehicle", VehicleIdMaxLength);
        ClientName = clientName;
        VehicleName = vehicleName;
        ReceivingDatetime = receivingDatetime ?? DateTime.UtcNow;
        Fault = Guard.NotNullOrWhiteSpace(fault, "Fault", 1000);
        Status = string.IsNullOrWhiteSpace(status) ? "New" : status.Trim();

        if (estimateItems is not null)
            _estimateItems.AddRange(estimateItems);
        EstimateTotal = _estimateItems.Sum(i => i.TotalPrice);

        if (jobCard is not null)
            JobCard = jobCard;

        if (invoice is not null)
            Invoice = invoice;

        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(
        string? fault,
        string? status,
        DateTime? receivingDatetime,
        string? clientName,
        string? vehicleName)
    {
        if (!string.IsNullOrWhiteSpace(fault))
            Fault = fault.Trim();
        if (!string.IsNullOrWhiteSpace(status))
            Status = status.Trim();
        if (receivingDatetime.HasValue)
            ReceivingDatetime = receivingDatetime.Value;
        if (clientName is not null)
            ClientName = clientName;
        if (vehicleName is not null)
            VehicleName = vehicleName;

        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void Start(DateTime? when = null)
    {
        Status = "In Progress";
        StartDatetime = when ?? DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void Close(DateTime? when = null)
    {
        Status = "Closed";
        CloseDatetime = when ?? DateTime.UtcNow;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void UpdateEstimate(IEnumerable<RepairEstimateItem> items)
    {
        _estimateItems.Clear();
        if (items is not null)
            _estimateItems.AddRange(items);
        EstimateTotal = _estimateItems.Sum(i => i.TotalPrice);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void UpdateJobCard(
        string? assignedEmployee,
        string? assignedEmployeeName,
        decimal laborHours,
        decimal laborRate,
        string? status,
        string? notes)
    {
        JobCard = new JobCardDetails(assignedEmployee, assignedEmployeeName, laborHours, laborRate, status, notes);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void GenerateInvoice(string invoiceNumber, DateTime? issuedDate = null, string? notes = null)
    {
        var total = EstimateTotal + JobCard.LaborCost;
        Invoice = new RepairInvoiceDetails(
            invoiceNumber,
            total,
            paidAmount: 0,
            paymentMethod: "Cash",
            paymentStatus: "unpaid",
            issuedDate: issuedDate ?? DateTime.UtcNow,
            notes: notes,
            payments: null);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void RecordPayment(decimal amount, string method, decimal creditApplied = 0)
    {
        Invoice.AddPayment(amount, method, creditApplied);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void UpdateInvoice(decimal totalAmount, string? paymentMethod, string? paymentStatus, string? notes)
    {
        Invoice.Update(totalAmount, paymentMethod, paymentStatus, notes);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void MarkStockDeducted()
    {
        StockDeducted = true;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

