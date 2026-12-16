using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Purchases;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class PurchaseOrderConfiguration : IEntityTypeConfiguration<PurchaseOrder>
{
    private sealed record PurchaseOrderLineJson(
        string Id,
        string ProductId,
        string Name,
        decimal Quantity,
        decimal ReceivedQuantity,
        decimal UnitCost,
        decimal Total);

    private static readonly ValueConverter<List<PurchaseOrderLine>, string> LinesConverter = new(
        lines => JsonPersistence.Serialize(
            lines.Select(l => new PurchaseOrderLineJson(
                l.Id, l.ProductId, l.Name, l.Quantity, l.ReceivedQuantity, l.UnitCost, l.Total)).ToList()),
        json => JsonPersistence.DeserializeList<PurchaseOrderLineJson>(json)
            .Select(l => new PurchaseOrderLine(
                l.Id, l.ProductId, l.Name, l.Quantity, l.ReceivedQuantity, l.UnitCost))
            .ToList());

    private static readonly ValueComparer<List<PurchaseOrderLine>> LinesComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    public void Configure(EntityTypeBuilder<PurchaseOrder> builder)
    {
        builder.ToTable("purchase_orders");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id)
            .HasMaxLength(PurchaseOrder.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(p => p.SequenceNumber)
            .HasMaxLength(PurchaseOrder.SequenceNumberMaxLength)
            .IsRequired();

        builder.Property(p => p.SupplierId)
            .HasMaxLength(PurchaseOrder.SupplierIdMaxLength)
            .IsRequired();

        builder.Property(p => p.SupplierName)
            .HasMaxLength(150);

        builder.Property(p => p.Subtotal)
            .HasPrecision(18, 2)
            .HasDefaultValue(0m);

        builder.Property(p => p.TaxAmount)
            .HasPrecision(18, 2)
            .HasDefaultValue(0m);

        builder.Property(p => p.Total)
            .HasPrecision(18, 2)
            .HasDefaultValue(0m);

        builder.Property(p => p.Status)
            .HasMaxLength(PurchaseOrder.StatusMaxLength)
            .IsRequired();

        builder.Property(p => p.OrderedAt);

        builder.Property(p => p.ReceivedAt);

        builder.Property(p => p.Notes)
            .HasMaxLength(PurchaseOrder.NotesMaxLength);

        builder.Property(p => p.IsDemo)
            .HasDefaultValue(false);

        builder.Property<List<PurchaseOrderLine>>("PersistedLines")
            .HasColumnName("lines")
            .HasColumnType("longtext")
            .HasConversion(LinesConverter)
            .Metadata.SetValueComparer(LinesComparer);

        builder.Property(p => p.CreatedAtUtc)
            .IsRequired();

        builder.Property(p => p.UpdatedAtUtc);

        builder.HasIndex(p => p.SequenceNumber).IsUnique();
        builder.HasIndex(p => p.SupplierId);
        builder.HasIndex(p => p.Status);
    }
}

