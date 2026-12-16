using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Inventory;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for stock reservations.
/// </summary>
internal sealed class StockReservationConfiguration : IEntityTypeConfiguration<StockReservation>
{
    public void Configure(EntityTypeBuilder<StockReservation> builder)
    {
        builder.ToTable("stock_reservations");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id)
            .HasColumnName("id")
            .HasMaxLength(StockReservation.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(r => r.ProductId)
            .HasColumnName("product_id")
            .HasMaxLength(StockReservation.ProductIdMaxLength)
            .IsRequired();

        builder.Property(r => r.ProductName)
            .HasColumnName("product_name")
            .HasMaxLength(StockReservation.ProductNameMaxLength)
            .IsRequired();

        builder.Property(r => r.Quantity)
            .HasColumnName("quantity")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(r => r.ReferenceId)
            .HasColumnName("reference_id")
            .HasMaxLength(StockReservation.ReferenceIdMaxLength);

        builder.Property(r => r.ReferenceType)
            .HasColumnName("reference_type")
            .HasMaxLength(20)
            .HasConversion(
                rt => rt.ToLabel(),
                l => MovementReferenceTypeMapper.FromLabelOrDefault(l))
            .IsRequired();

        builder.Property(r => r.Status)
            .HasColumnName("status")
            .HasMaxLength(16)
            .HasConversion(
                s => s.ToLabel(),
                l => ReservationStatusMapper.FromLabelOrDefault(l))
            .IsRequired();

        builder.Property(r => r.ReservedBy)
            .HasColumnName("reserved_by")
            .HasMaxLength(StockReservation.ReservedByMaxLength);

        builder.Property(r => r.Notes)
            .HasColumnName("notes")
            .HasMaxLength(StockReservation.NotesMaxLength);

        builder.Property(r => r.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(r => r.ClosedAtUtc)
            .HasColumnName("closed_at_utc");

        builder.HasIndex(r => r.ProductId);
        builder.HasIndex(r => r.ReferenceId);
        builder.HasIndex(r => r.Status);
    }
}
