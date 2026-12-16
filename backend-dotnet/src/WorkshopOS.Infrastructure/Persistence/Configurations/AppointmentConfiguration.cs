using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the Appointment aggregate. Status is persisted with
/// the frontend's exact labels ("Checked In", "In Progress", "No Show").
/// The vehicle reference is a real cascade FK (deleting a vehicle — which
/// happens when its client is deleted — removes the appointment too); the
/// client id is indexed for filters but left without an FK to keep a single
/// cascade path (client → vehicle → appointment).
/// </summary>
internal sealed class AppointmentConfiguration : IEntityTypeConfiguration<Appointment>
{
    public void Configure(EntityTypeBuilder<Appointment> builder)
    {
        builder.ToTable("appointments");

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(a => a.SequenceNumber)
            .HasColumnName("sequence_number")
            .HasMaxLength(Appointment.SequenceNumberMaxLength)
            .IsRequired();

        builder.HasIndex(a => a.SequenceNumber)
            .IsUnique()
            .HasDatabaseName("ix_appointments_sequence_number_unique");

        builder.Property(a => a.ClientId)
            .HasColumnName("client_id");

        builder.HasIndex(a => a.ClientId)
            .HasDatabaseName("ix_appointments_client");

        builder.Property(a => a.ClientName)
            .HasColumnName("client_name")
            .HasMaxLength(Appointment.ClientNameMaxLength)
            .IsRequired();

        builder.Property(a => a.VehicleId)
            .HasColumnName("vehicle_id");

        builder
            .HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(a => a.VehicleId)
            .OnDelete(DeleteBehavior.Cascade)
            .HasConstraintName("fk_appointments_vehicle");

        builder.Property(a => a.VehicleName)
            .HasColumnName("vehicle_name")
            .HasMaxLength(Appointment.VehicleNameMaxLength)
            .IsRequired();

        builder.Property(a => a.Service)
            .HasColumnName("service")
            .HasMaxLength(Appointment.ServiceMaxLength)
            .IsRequired();

        builder.Property(a => a.ScheduledAtUtc)
            .HasColumnName("scheduled_at_utc");

        builder.HasIndex(a => a.ScheduledAtUtc)
            .HasDatabaseName("ix_appointments_scheduled_at");

        builder.Property(a => a.DurationMinutes)
            .HasColumnName("duration_minutes")
            .IsRequired();

        builder.Property(a => a.TechnicianId)
            .HasColumnName("technician_id")
            .HasMaxLength(Appointment.TechnicianIdMaxLength);

        builder.Property(a => a.TechnicianName)
            .HasColumnName("technician_name")
            .HasMaxLength(Appointment.TechnicianNameMaxLength);

        builder.Property(a => a.Priority)
            .HasColumnName("priority")
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(a => a.Status)
            .HasColumnName("status")
            .HasConversion(s => StatusToLabel(s), l => StatusFromLabel(l))
            .HasMaxLength(16)
            .IsRequired();

        builder.HasIndex(a => a.Status)
            .HasDatabaseName("ix_appointments_status");

        builder.Property(a => a.Problem)
            .HasColumnName("problem")
            .HasMaxLength(Appointment.ProblemMaxLength)
            .IsRequired();

        builder.Property(a => a.Notes)
            .HasColumnName("notes")
            .HasMaxLength(Appointment.NotesMaxLength);

        builder.Property(a => a.IsDemo)
            .HasColumnName("is_demo")
            .IsRequired();

        builder.Property(a => a.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(a => a.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");
    }

    private static string StatusToLabel(AppointmentStatus status) => status.ToLabel();

    private static AppointmentStatus StatusFromLabel(string label) =>
        AppointmentStatusMapper.TryFromLabel(label, out var status)
            ? status
            : throw new InvalidOperationException($"Unknown appointment status '{label}'.");
}
