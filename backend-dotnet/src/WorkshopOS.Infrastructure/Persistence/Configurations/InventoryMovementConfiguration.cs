using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Inventory;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the InventoryMovement ledger lines.
/// </summary>
internal sealed class InventoryMovementConfiguration : IEntityTypeConfiguration<InventoryMovement>
{
    private static MovementType ParseMovementType(string label) =>
        MovementTypeMapper.TryFromLabel(label, out var t) ? t : MovementType.StockIn;

    public void Configure(EntityTypeBuilder<InventoryMovement> builder)
    {
        builder.ToTable("inventory_movements");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id)
            .HasColumnName("id")
            .HasMaxLength(InventoryMovement.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(m => m.ProductId)
            .HasColumnName("product_id")
            .HasMaxLength(InventoryMovement.ProductIdMaxLength)
            .IsRequired();

        builder.Property(m => m.ProductName)
            .HasColumnName("product_name")
            .HasMaxLength(InventoryMovement.ProductNameMaxLength)
            .IsRequired();

        builder.Property(m => m.Type)
            .HasColumnName("type")
            .HasMaxLength(16)
            .HasConversion(
                t => t.ToLabel(),
                l => ParseMovementType(l))
            .IsRequired();

        builder.Property(m => m.Quantity)
            .HasColumnName("quantity")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(m => m.PreviousStock)
            .HasColumnName("previous_stock")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(m => m.NewStock)
            .HasColumnName("new_stock")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(m => m.Reason)
            .HasColumnName("reason")
            .HasMaxLength(InventoryMovement.ReasonMaxLength);

        builder.Property(m => m.ReferenceId)
            .HasColumnName("reference_id")
            .HasMaxLength(InventoryMovement.ReferenceIdMaxLength);

        builder.Property(m => m.ReferenceType)
            .HasColumnName("reference_type")
            .HasMaxLength(20)
            .HasConversion(
                rt => rt.ToLabel(),
                l => MovementReferenceTypeMapper.FromLabelOrDefault(l))
            .IsRequired();

        builder.Property(m => m.CreatedBy)
            .HasColumnName("created_by")
            .HasMaxLength(InventoryMovement.CreatedByMaxLength);

        builder.Property(m => m.OccurredAtUtc)
            .HasColumnName("occurred_at_utc")
            .IsRequired();

        builder.Property(m => m.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.HasIndex(m => m.ProductId);
        builder.HasIndex(m => m.CreatedAtUtc);
        builder.HasIndex(m => m.OccurredAtUtc);
        builder.HasIndex(m => m.ReferenceId);
    }
}
