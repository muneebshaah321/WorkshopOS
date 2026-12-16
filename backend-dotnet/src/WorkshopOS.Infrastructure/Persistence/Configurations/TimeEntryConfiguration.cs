using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.TimeTracking;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the time ledger. The technician and job-card columns are
/// plain indexed strings rather than foreign keys: a closed job or a deleted
/// technician must not erase the hours that were booked, and imported rows
/// carry ids from modules that are still keyed differently.
/// </summary>
internal sealed class TimeEntryConfiguration : IEntityTypeConfiguration<TimeEntry>
{
    public void Configure(EntityTypeBuilder<TimeEntry> builder)
    {
        builder.ToTable("time_entries");

        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id)
            .HasColumnName("id")
            .HasMaxLength(TimeEntry.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(t => t.EmployeeId)
            .HasColumnName("employee_id")
            .HasMaxLength(TimeEntry.EmployeeIdMaxLength)
            .IsRequired();

        builder.HasIndex(t => t.EmployeeId)
            .HasDatabaseName("ix_time_entries_employee");

        builder.Property(t => t.EmployeeName)
            .HasColumnName("employee_name")
            .HasMaxLength(TimeEntry.EmployeeNameMaxLength)
            .IsRequired();

        builder.Property(t => t.Action)
            .HasColumnName("action")
            .HasConversion(a => ActionToLabel(a), l => ActionFromLabel(l))
            .HasMaxLength(24)
            .IsRequired();

        builder.HasIndex(t => t.Action)
            .HasDatabaseName("ix_time_entries_action");

        builder.Property(t => t.JobCardId)
            .HasColumnName("job_card_id")
            .HasMaxLength(TimeEntry.JobCardIdMaxLength);

        builder.HasIndex(t => t.JobCardId)
            .HasDatabaseName("ix_time_entries_job_card");

        builder.Property(t => t.JobRef)
            .HasColumnName("job_ref")
            .HasMaxLength(TimeEntry.JobRefMaxLength);

        builder.Property(t => t.Notes)
            .HasColumnName("notes")
            .HasMaxLength(TimeEntry.NotesMaxLength);

        builder.Property(t => t.DurationMinutes)
            .HasColumnName("duration_minutes")
            .IsRequired();

        builder.Property(t => t.StartedAtUtc)
            .HasColumnName("started_at_utc")
            .IsRequired();

        builder.Property(t => t.WorkDate)
            .HasColumnName("work_date")
            .IsRequired();

        builder.HasIndex(t => t.WorkDate)
            .HasDatabaseName("ix_time_entries_work_date");

        builder.Property(t => t.Source)
            .HasColumnName("source")
            .HasConversion(s => SourceToLabel(s), l => SourceFromLabel(l))
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(t => t.Status)
            .HasColumnName("status")
            .HasConversion(s => StatusToLabel(s), l => StatusFromLabel(l))
            .HasMaxLength(16)
            .IsRequired();

        builder.HasIndex(t => t.Status)
            .HasDatabaseName("ix_time_entries_status");

        builder.Property(t => t.ClockSessionId)
            .HasColumnName("clock_session_id")
            .HasMaxLength(64);

        builder.Property(t => t.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(t => t.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");
    }

    private static string ActionToLabel(TimeEntryAction action) => action.ToLabel();

    private static TimeEntryAction ActionFromLabel(string label) =>
        TimeEntryActionMapper.TryFromLabel(label, out var action)
            ? action
            : throw new InvalidOperationException($"Unknown time entry action '{label}'.");

    private static string SourceToLabel(TimeEntrySource source) => source.ToLabel();

    private static TimeEntrySource SourceFromLabel(string label) =>
        TimeEntrySourceMapper.TryFromLabel(label, out var source)
            ? source
            : throw new InvalidOperationException($"Unknown time entry source '{label}'.");

    private static string StatusToLabel(TimeEntryStatus status) => status.ToLabel();

    private static TimeEntryStatus StatusFromLabel(string label) =>
        TimeEntryStatusMapper.TryFromLabel(label, out var status)
            ? status
            : throw new InvalidOperationException($"Unknown time entry status '{label}'.");
}
