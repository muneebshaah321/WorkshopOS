using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Models;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class VehicleModelConfiguration : IEntityTypeConfiguration<VehicleModel>
{
    public void Configure(EntityTypeBuilder<VehicleModel> builder)
    {
        builder.ToTable("vehicle_models");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id)
            .HasColumnName("id")
            .HasMaxLength(VehicleModel.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(m => m.ManufacturerId)
            .HasColumnName("manufacturer_id")
            .HasMaxLength(VehicleModel.ManufacturerIdMaxLength)
            .IsRequired();

        builder.Property(m => m.Name)
            .HasColumnName("name")
            .HasMaxLength(VehicleModel.NameMaxLength)
            .IsRequired();

        builder.Property(m => m.VinNumber)
            .HasColumnName("vin_number")
            .HasMaxLength(VehicleModel.VinNumberMaxLength);

        builder.Property(m => m.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(m => m.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        builder.HasIndex(m => m.ManufacturerId);
        builder.HasIndex(m => m.Name);
    }
}

