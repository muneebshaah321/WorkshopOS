using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.WorkOrders;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the WorkOrder aggregate. The job item grid lives in a
/// JSON column and the order total is persisted alongside it (recomputed on
/// every write). The vehicle reference is a cascade FK; the inspection /
/// estimate links are plain indexed columns.
/// </summary>
internal sealed class WorkOrderConfiguration : IEntityTypeConfiguration<WorkOrder>
{
    /// <summary>JSON shape of one job line (camelCase keys, total persisted per line).</summary>
    private sealed record WorkOrderItemJson(string Name, decimal Quantity, decimal Price, decimal TotalPrice);

    private static readonly ValueConverter<List<WorkOrderItem>, string> ItemsConverter = new(
        items => JsonPersistence.Serialize(
            items.Select(item => new WorkOrderItemJson(item.Name, item.Quantity, item.Price, item.TotalPrice)).ToList()),
        json => JsonPersistence.DeserializeList<WorkOrderItemJson>(json)
            .Select(item => new WorkOrderItem(item.Name, item.Quantity, item.Price))
            .ToList());

    private static readonly ValueComparer<List<WorkOrderItem>> ItemsComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    public void Configure(EntityTypeBuilder<WorkOrder> builder)
    {
        builder.ToTable("work_orders");

        builder.HasKey(w => w.Id);
        builder.Property(w => w.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(w => w.OrderNumber)
            .HasColumnName("order_number")
            .HasMaxLength(WorkOrder.OrderNumberMaxLength)
            .IsRequired();

        builder.HasIndex(w => w.OrderNumber)
            .IsUnique()
            .HasDatabaseName("ix_work_orders_order_number_unique");

        builder.Property(w => w.ClientId)
            .HasColumnName("client_id");

        builder.HasIndex(w => w.ClientId)
            .HasDatabaseName("ix_work_orders_client");

        builder.Property(w => w.ClientName)
            .HasColumnName("client_name")
            .HasMaxLength(WorkOrder.ClientNameMaxLength)
            .IsRequired();

        builder.Property(w => w.VehicleId)
            .HasColumnName("vehicle_id");

        builder
            .HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(w => w.VehicleId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("fk_work_orders_vehicle");

        builder.Property(w => w.VehicleName)
            .HasColumnName("vehicle_name")
            .HasMaxLength(WorkOrder.VehicleNameMaxLength)
            .IsRequired();

        builder.Property(w => w.InspectionId)
            .HasColumnName("inspection_id");

        builder.HasIndex(w => w.InspectionId)
            .HasDatabaseName("ix_work_orders_inspection");

        builder.Property(w => w.EstimateId)
            .HasColumnName("estimate_id");

        builder.HasIndex(w => w.EstimateId)
            .HasDatabaseName("ix_work_orders_estimate");

        builder.Property(w => w.TechnicianId)
            .HasColumnName("technician_id")
            .HasMaxLength(WorkOrder.TechnicianIdMaxLength);

        builder.Property(w => w.TechnicianName)
            .HasColumnName("technician_name")
            .HasMaxLength(WorkOrder.TechnicianNameMaxLength);

        builder.Property(w => w.Status)
            .HasColumnName("status")
            .HasConversion(s => StatusToLabel(s), l => StatusFromLabel(l))
            .HasMaxLength(16)
            .IsRequired();

        builder.HasIndex(w => w.Status)
            .HasDatabaseName("ix_work_orders_status");

        builder.Property(w => w.Priority)
            .HasColumnName("priority")
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(w => w.Notes)
            .HasColumnName("notes")
            .HasMaxLength(WorkOrder.NotesMaxLength);

        builder.Property(w => w.PackageName)
            .HasColumnName("package_name")
            .HasMaxLength(WorkOrder.PackageNameMaxLength);

        builder
            .Property(typeof(List<WorkOrderItem>), "PersistedItems")
            .HasColumnName("items")
            .HasColumnType("json")
            .HasConversion(ItemsConverter, ItemsComparer);

        builder.Property(w => w.TotalAmount)
            .HasColumnName("total_amount")
            .HasColumnType("decimal(12,2)")
            .IsRequired();

        builder.Property(w => w.StartDateUtc)
            .HasColumnName("start_date_utc");

        builder.Property(w => w.DueDateUtc)
            .HasColumnName("due_date_utc");

        builder.Property(w => w.ApprovedAtUtc)
            .HasColumnName("approved_at_utc");

        builder.Property(w => w.CompletedAtUtc)
            .HasColumnName("completed_at_utc");

        builder.Property(w => w.CancelledReason)
            .HasColumnName("cancelled_reason")
            .HasMaxLength(WorkOrder.CancelledReasonMaxLength);

        builder.Property(w => w.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(w => w.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");
    }

    private static string StatusToLabel(WorkOrderStatus status) => status.ToLabel();

    private static WorkOrderStatus StatusFromLabel(string label) =>
        WorkOrderStatusMapper.TryFromLabel(label, out var status)
            ? status
            : throw new InvalidOperationException($"Unknown work order status '{label}'.");
}
