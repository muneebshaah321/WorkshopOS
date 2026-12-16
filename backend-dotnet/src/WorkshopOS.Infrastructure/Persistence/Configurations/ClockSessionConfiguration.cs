using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for attendance sessions. The partial unique index that
/// guarantees "one open session per technician" cannot be expressed portable
/// across MySQL and SQLite, so the invariant is enforced in the command
/// handler and backed by the (technician, status) index used for the lookup.
/// </summary>
internal sealed class ClockSessionConfiguration : IEntityTypeConfiguration<ClockSession>
{
    public void Configure(EntityTypeBuilder<ClockSession> builder)
    {
        builder.ToTable("clock_sessions");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id)
            .HasColumnName("id")
            .HasMaxLength(ClockSession.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(c => c.TechnicianId)
            .HasColumnName("technician_id")
            .HasMaxLength(ClockSession.TechnicianIdMaxLength)
            .IsRequired();

        builder.Property(c => c.TechnicianName)
            .HasColumnName("technician_name")
            .HasMaxLength(ClockSession.TechnicianNameMaxLength)
            .IsRequired();

        builder.Property(c => c.JobCardId)
            .HasColumnName("job_card_id")
            .HasMaxLength(ClockSession.JobCardIdMaxLength);

        builder.Property(c => c.JobRef)
            .HasColumnName("job_ref")
            .HasMaxLength(ClockSession.JobRefMaxLength);

        builder.Property(c => c.StartedAtUtc)
            .HasColumnName("started_at_utc")
            .IsRequired();

        builder.Property(c => c.EndedAtUtc)
            .HasColumnName("ended_at_utc");

        builder.Property(c => c.BreakMinutes)
            .HasColumnName("break_minutes")
            .IsRequired();

        builder.Property(c => c.Status)
            .HasColumnName("status")
            .HasConversion(s => StatusToLabel(s), l => StatusFromLabel(l))
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(c => c.Notes)
            .HasColumnName("notes")
            .HasMaxLength(ClockSession.NotesMaxLength);

        builder.Property(c => c.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(c => c.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        // Drives the open-session lookup and the "on the floor" counter.
        builder.HasIndex(c => new { c.TechnicianId, c.Status })
            .HasDatabaseName("ix_clock_sessions_technician_status");

        builder.HasIndex(c => c.StartedAtUtc)
            .HasDatabaseName("ix_clock_sessions_started_at_utc");

        builder.HasIndex(c => c.JobCardId)
            .HasDatabaseName("ix_clock_sessions_job_card");
    }

    private static string StatusToLabel(ClockSessionStatus status) => status.ToLabel();

    private static ClockSessionStatus StatusFromLabel(string label) =>
        ClockSessionStatusMapper.TryFromLabel(label, out var status)
            ? status
            : throw new InvalidOperationException($"Unknown clock session status '{label}'.");
}
