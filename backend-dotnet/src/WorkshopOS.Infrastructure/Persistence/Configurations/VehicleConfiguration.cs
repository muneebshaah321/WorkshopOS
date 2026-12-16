using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the Vehicle entity (child of the Client aggregate).
/// Deleting a client cascades to its vehicles. Optional fields (make, model,
/// year, VIN, …) are stored as NULL when empty; the VIN unique index ignores
/// NULLs, so VIN uniqueness only applies to vehicles that have one.
/// </summary>
internal sealed class VehicleConfiguration : IEntityTypeConfiguration<Vehicle>
{
    public void Configure(EntityTypeBuilder<Vehicle> builder)
    {
        builder.ToTable("vehicles");

        builder.HasKey(v => v.Id);
        builder.Property(v => v.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(v => v.ClientId)
            .HasColumnName("client_id");

        builder.Property(v => v.Make)
            .HasColumnName("make")
            .HasMaxLength(Vehicle.MakeMaxLength)
            .IsRequired(false);

        builder.Property(v => v.Model)
            .HasColumnName("model")
            .HasMaxLength(Vehicle.ModelMaxLength)
            .IsRequired(false);

        builder.Property(v => v.Year)
            .HasColumnName("year")
            .HasMaxLength(Vehicle.YearMaxLength)
            .IsRequired(false);

        builder.Property(v => v.RegistrationNumber)
            .HasColumnName("registration_number")
            .HasMaxLength(Vehicle.RegistrationNumberMaxLength)
            .IsRequired(false);

        builder.Property(v => v.Vin)
            .HasColumnName("vin")
            .HasMaxLength(Vehicle.VinMaxLength)
            .IsRequired(false);

        builder.HasIndex(v => v.Vin)
            .IsUnique()
            .HasDatabaseName("ix_vehicles_vin_unique");

        builder.Property(v => v.Color)
            .HasColumnName("color")
            .HasMaxLength(Vehicle.ColorMaxLength)
            .IsRequired(false);

        builder.Property(v => v.Mileage)
            .HasColumnName("mileage")
            .HasMaxLength(Vehicle.MileageMaxLength)
            .IsRequired(false);

        builder.Property(v => v.Transmission)
            .HasColumnName("transmission")
            .HasMaxLength(Vehicle.TransmissionMaxLength)
            .IsRequired();

        builder.Property(v => v.FuelType)
            .HasColumnName("fuel_type")
            .HasMaxLength(Vehicle.FuelTypeMaxLength)
            .IsRequired();

        builder.Property(v => v.Notes)
            .HasColumnName("notes")
            .HasMaxLength(Vehicle.NotesMaxLength);

        builder.Property(v => v.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(v => v.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        builder
            .HasOne<Client>()
            .WithMany(client => client.Vehicles)
            .HasForeignKey(v => v.ClientId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("fk_vehicles_client");
    }
}
