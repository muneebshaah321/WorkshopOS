using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Repairing;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class RepairingConfiguration : IEntityTypeConfiguration<Domain.Repairing.Repairing>
{
    private sealed record EstimateItemJson(
        string Id,
        string? ProductId,
        string Description,
        decimal Quantity,
        decimal Price);

    private static readonly ValueConverter<List<RepairEstimateItem>, string> ItemsConverter = new(
        items => JsonPersistence.Serialize(
            items.Select(i => new EstimateItemJson(i.Id, i.ProductId, i.Description, i.Quantity, i.Price)).ToList()),
        json => JsonPersistence.DeserializeList<EstimateItemJson>(json)
            .Select(i => new RepairEstimateItem(i.Id, i.ProductId, i.Description, i.Quantity, i.Price))
            .ToList());

    private static readonly ValueComparer<List<RepairEstimateItem>> ItemsComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    private sealed record PaymentJson(decimal Amount, string Method, decimal CreditApplied, DateTime PaidAt);

    private sealed record InvoiceJson(
        string InvoiceNumber,
        decimal TotalAmount,
        decimal PaidAmount,
        string PaymentMethod,
        string PaymentStatus,
        DateTime? IssuedDate,
        string? Notes,
        List<PaymentJson>? Payments);

    private static readonly ValueConverter<RepairInvoiceDetails, string> InvoiceConverter = new(
        inv => JsonPersistence.Serialize(new InvoiceJson(
            inv.InvoiceNumber,
            inv.TotalAmount,
            inv.PaidAmount,
            inv.PaymentMethod,
            inv.PaymentStatus,
            inv.IssuedDate,
            inv.Notes,
            inv.Payments.Select(p => new PaymentJson(p.Amount, p.Method, p.CreditApplied, p.PaidAt)).ToList())),
        json => DeserializeInvoice(json));

    private static RepairInvoiceDetails DeserializeInvoice(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new RepairInvoiceDetails();
        try
        {
            var raw = System.Text.Json.JsonSerializer.Deserialize<InvoiceJson>(json, JsonPersistence.Options);
            if (raw == null) return new RepairInvoiceDetails();
            var payments = (raw.Payments ?? new List<PaymentJson>())
                .Select(p => new PaymentEntry(p.Amount, p.Method, p.CreditApplied, p.PaidAt));
            return new RepairInvoiceDetails(
                raw.InvoiceNumber, raw.TotalAmount, raw.PaidAmount, raw.PaymentMethod, raw.PaymentStatus, raw.IssuedDate, raw.Notes, payments);
        }
        catch
        {
            return new RepairInvoiceDetails();
        }
    }

    private sealed record JobCardJson(
        string? AssignedEmployee,
        string? AssignedEmployeeName,
        decimal LaborHours,
        decimal LaborRate,
        string? Status,
        string? Notes);

    private static readonly ValueConverter<JobCardDetails, string> JobCardConverter = new(
        jc => JsonPersistence.Serialize(new JobCardJson(
            jc.AssignedEmployee, jc.AssignedEmployeeName, jc.LaborHours, jc.LaborRate, jc.Status, jc.Notes)),
        json => DeserializeJobCard(json));

    private static JobCardDetails DeserializeJobCard(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new JobCardDetails();
        try
        {
            var raw = System.Text.Json.JsonSerializer.Deserialize<JobCardJson>(json, JsonPersistence.Options);
            if (raw == null) return new JobCardDetails();
            return new JobCardDetails(
                raw.AssignedEmployee, raw.AssignedEmployeeName, raw.LaborHours, raw.LaborRate, raw.Status, raw.Notes);
        }
        catch
        {
            return new JobCardDetails();
        }
    }

    public void Configure(EntityTypeBuilder<Domain.Repairing.Repairing> builder)
    {
        builder.ToTable("repairing");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id)
            .HasColumnName("id")
            .HasMaxLength(Domain.Repairing.Repairing.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(r => r.SequenceNumber)
            .HasColumnName("sequence_number")
            .HasMaxLength(Domain.Repairing.Repairing.SequenceNumberMaxLength)
            .IsRequired();

        builder.Property(r => r.ClientId)
            .HasColumnName("client_id")
            .HasMaxLength(Domain.Repairing.Repairing.ClientIdMaxLength)
            .IsRequired();

        builder.Property(r => r.VehicleId)
            .HasColumnName("vehicle_id")
            .HasMaxLength(Domain.Repairing.Repairing.VehicleIdMaxLength)
            .IsRequired();

        builder.Property(r => r.ClientName)
            .HasColumnName("client_name")
            .HasMaxLength(140);

        builder.Property(r => r.VehicleName)
            .HasColumnName("vehicle_name")
            .HasMaxLength(140);

        builder.Property(r => r.ReceivingDatetime)
            .HasColumnName("receiving_datetime")
            .IsRequired();

        builder.Property(r => r.Fault)
            .HasColumnName("fault")
            .HasMaxLength(1000)
            .IsRequired();

        builder.Property(r => r.Status)
            .HasColumnName("status")
            .HasMaxLength(Domain.Repairing.Repairing.StatusMaxLength)
            .IsRequired();

        builder.Property(r => r.EstimateTotal)
            .HasColumnName("estimate_total")
            .HasColumnType("decimal(12,2)")
            .IsRequired();

        builder.Property(r => r.StartDatetime)
            .HasColumnName("start_datetime");

        builder.Property(r => r.CloseDatetime)
            .HasColumnName("close_datetime");

        builder.Property(r => r.StockDeducted)
            .HasColumnName("stock_deducted")
            .IsRequired();

        builder.Property<List<RepairEstimateItem>>("PersistedEstimateItems")
            .HasColumnName("estimate_items")
            .HasColumnType("longtext")
            .HasConversion(ItemsConverter)
            .Metadata.SetValueComparer(ItemsComparer);

        builder.Property(r => r.JobCard)
            .HasColumnName("job_card")
            .HasColumnType("longtext")
            .HasConversion(JobCardConverter);

        builder.Property(r => r.Invoice)
            .HasColumnName("invoice")
            .HasColumnType("longtext")
            .HasConversion(InvoiceConverter);

        builder.Property(r => r.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(r => r.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        builder.HasIndex(r => r.SequenceNumber).IsUnique();
        builder.HasIndex(r => r.ClientId);
        builder.HasIndex(r => r.VehicleId);
        builder.HasIndex(r => r.Status);
    }
}

