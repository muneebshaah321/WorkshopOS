using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the Estimate aggregate. The priced lines live in a
/// JSON column (camelCase, lowercase kind codes); money percentages use
/// decimal(5,2). The vehicle reference is a cascade FK like the other
/// workshop tables; the inspection link is a plain indexed column.
/// </summary>
internal sealed class EstimateConfiguration : IEntityTypeConfiguration<Estimate>
{
    /// <summary>JSON shape of one priced line (camelCase keys, lowercase kind).</summary>
    private sealed record EstimateLineJson(
        string Description,
        decimal Quantity,
        decimal UnitPrice,
        string Kind,
        string? SourceItem,
        string? Severity);

    private static readonly ValueConverter<List<EstimateLine>, string> LinesConverter = new(
        lines => JsonPersistence.Serialize(
            lines.Select(line => new EstimateLineJson(
                line.Description,
                line.Quantity,
                line.UnitPrice,
                line.Kind,
                line.SourceItem,
                line.Severity)).ToList()),
        json => JsonPersistence.DeserializeList<EstimateLineJson>(json)
            .Select(line => new EstimateLine(line.Description, line.Quantity, line.UnitPrice, line.Kind, line.SourceItem, line.Severity))
            .ToList());

    private static readonly ValueComparer<List<EstimateLine>> LinesComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    public void Configure(EntityTypeBuilder<Estimate> builder)
    {
        builder.ToTable("estimates");

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(e => e.EstimateNumber)
            .HasColumnName("estimate_number")
            .HasMaxLength(Estimate.EstimateNumberMaxLength)
            .IsRequired();

        builder.HasIndex(e => e.EstimateNumber)
            .IsUnique()
            .HasDatabaseName("ix_estimates_estimate_number_unique");

        builder.Property(e => e.ClientId)
            .HasColumnName("client_id");

        builder.HasIndex(e => e.ClientId)
            .HasDatabaseName("ix_estimates_client");

        builder.Property(e => e.ClientName)
            .HasColumnName("client_name")
            .HasMaxLength(Estimate.ClientNameMaxLength)
            .IsRequired();

        builder.Property(e => e.VehicleId)
            .HasColumnName("vehicle_id");

        builder
            .HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(e => e.VehicleId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("fk_estimates_vehicle");

        builder.Property(e => e.VehicleName)
            .HasColumnName("vehicle_name")
            .HasMaxLength(Estimate.VehicleNameMaxLength)
            .IsRequired();

        builder.Property(e => e.InspectionId)
            .HasColumnName("inspection_id");

        builder.HasIndex(e => e.InspectionId)
            .HasDatabaseName("ix_estimates_inspection");

        builder
            .Property(typeof(List<EstimateLine>), "PersistedLines")
            .HasColumnName("lines")
            .HasColumnType("json")
            .IsRequired()
            .HasConversion(LinesConverter, LinesComparer);

        builder.Property(e => e.TaxPercent)
            .HasColumnName("tax_percent")
            .HasColumnType("decimal(5,2)")
            .IsRequired();

        builder.Property(e => e.DiscountPercent)
            .HasColumnName("discount_percent")
            .HasColumnType("decimal(5,2)")
            .IsRequired();

        builder.Property(e => e.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.HasIndex(e => e.Status)
            .HasDatabaseName("ix_estimates_status");

        builder.Property(e => e.ValidUntilUtc)
            .HasColumnName("valid_until_utc");

        builder.Property(e => e.Notes)
            .HasColumnName("notes")
            .HasMaxLength(Estimate.NotesMaxLength);

        builder.Property(e => e.ApprovedAtUtc)
            .HasColumnName("approved_at_utc");

        builder.Property(e => e.DeclinedAtUtc)
            .HasColumnName("declined_at_utc");

        builder.Property(e => e.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(e => e.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");
    }
}
