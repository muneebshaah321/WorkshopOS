using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the Inspection aggregate. The checklist (55-item
/// catalogue with per-item results) and the compressed photo evidence are
/// stored as MySQL JSON columns; the overall status uses the frontend's
/// lowercase codes. The vehicle reference is a cascade FK like the
/// appointments'; estimate / work order links are plain indexed columns
/// (those aggregates have their own lifecycle).
/// </summary>
internal sealed class InspectionConfiguration : IEntityTypeConfiguration<Inspection>
{
    /// <summary>JSON shape of one checklist line (camelCase keys, lowercase status codes).</summary>
    private sealed record ChecklistItemJson(string Label, string Category, string Status, string? Notes);

    private static readonly ValueConverter<List<InspectionChecklistItem>, string> ChecklistConverter = new(
        items => JsonPersistence.Serialize(
            items.Select(item => new ChecklistItemJson(item.Label, item.Category, item.Status.ToCode(), item.Notes)).ToList()),
        json => JsonPersistence.DeserializeList<ChecklistItemJson>(json)
            .Select(item => new InspectionChecklistItem(item.Label, item.Category, ChecklistItemStatusMapper.FromCode(item.Status), item.Notes))
            .ToList());

    private static readonly ValueComparer<List<InspectionChecklistItem>> ChecklistComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    private static readonly ValueConverter<List<string>, string> PhotosConverter = new(
        photos => JsonPersistence.Serialize(photos),
        json => JsonPersistence.DeserializeList<string>(json));

    private static readonly ValueComparer<List<string>> PhotosComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    public void Configure(EntityTypeBuilder<Inspection> builder)
    {
        builder.ToTable("inspections");

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(i => i.SequenceNumber)
            .HasColumnName("sequence_number")
            .HasMaxLength(Inspection.SequenceNumberMaxLength)
            .IsRequired();

        builder.HasIndex(i => i.SequenceNumber)
            .IsUnique()
            .HasDatabaseName("ix_inspections_sequence_number_unique");

        builder.Property(i => i.ClientId)
            .HasColumnName("client_id");

        builder.HasIndex(i => i.ClientId)
            .HasDatabaseName("ix_inspections_client");

        builder.Property(i => i.ClientName)
            .HasColumnName("client_name")
            .HasMaxLength(Inspection.ClientNameMaxLength)
            .IsRequired();

        builder.Property(i => i.VehicleId)
            .HasColumnName("vehicle_id");

        builder
            .HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(i => i.VehicleId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("fk_inspections_vehicle");

        builder.Property(i => i.VehicleName)
            .HasColumnName("vehicle_name")
            .HasMaxLength(Inspection.VehicleNameMaxLength)
            .IsRequired();

        builder.Property(i => i.Mileage)
            .HasColumnName("mileage");

        builder.Property(i => i.InspectorId)
            .HasColumnName("inspector_id")
            .HasMaxLength(Inspection.InspectorIdMaxLength);

        builder.Property(i => i.InspectorName)
            .HasColumnName("inspector_name")
            .HasMaxLength(Inspection.InspectorNameMaxLength);

        builder.Property(i => i.InspectedAtUtc)
            .HasColumnName("inspected_at_utc")
            .IsRequired();

        builder.Property(i => i.Notes)
            .HasColumnName("notes")
            .HasMaxLength(Inspection.NotesMaxLength);

        builder.Property(i => i.Recommendations)
            .HasColumnName("recommendations")
            .HasMaxLength(Inspection.RecommendationsMaxLength);

        builder.Property(i => i.OverallStatus)
            .HasColumnName("overall_status")
            .HasConversion(s => OverallToCode(s), c => OverallFromCode(c))
            .HasMaxLength(16)
            .IsRequired();

        builder.HasIndex(i => i.OverallStatus)
            .HasDatabaseName("ix_inspections_overall_status");

        builder
            .Property(typeof(List<InspectionChecklistItem>), "PersistedChecklist")
            .HasColumnName("checklist")
            .HasColumnType("json")
            .IsRequired()
            .HasConversion(ChecklistConverter, ChecklistComparer);

        builder
            .Property(typeof(List<string>), "PersistedPhotos")
            .HasColumnName("photos")
            .HasColumnType("json")
            .HasConversion(PhotosConverter, PhotosComparer);

        builder.Property(i => i.EstimateId)
            .HasColumnName("estimate_id");

        builder.HasIndex(i => i.EstimateId)
            .HasDatabaseName("ix_inspections_estimate");

        builder.Property(i => i.WorkOrderId)
            .HasColumnName("work_order_id");

        builder.HasIndex(i => i.WorkOrderId)
            .HasDatabaseName("ix_inspections_work_order");

        builder.Property(i => i.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(i => i.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");
    }

    private static string OverallToCode(InspectionOverallStatus status) => status.ToCode();

    private static InspectionOverallStatus OverallFromCode(string code) =>
        InspectionOverallStatusMapper.TryFromCode(code, out var status)
            ? status
            : InspectionOverallStatus.Pending;
}
