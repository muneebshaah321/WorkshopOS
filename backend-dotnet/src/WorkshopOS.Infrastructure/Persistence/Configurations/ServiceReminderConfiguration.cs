using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Reminders;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class ServiceReminderConfiguration : IEntityTypeConfiguration<ServiceReminder>
{
    public void Configure(EntityTypeBuilder<ServiceReminder> builder)
    {
        builder.ToTable("service_reminders");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id)
            .HasMaxLength(ServiceReminder.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(r => r.ClientId)
            .HasMaxLength(ServiceReminder.ClientIdMaxLength)
            .IsRequired();

        builder.Property(r => r.ClientName)
            .HasMaxLength(150);

        builder.Property(r => r.VehicleId)
            .HasMaxLength(ServiceReminder.VehicleIdMaxLength)
            .IsRequired();

        builder.Property(r => r.VehicleName)
            .HasMaxLength(150);

        builder.Property(r => r.Type)
            .HasMaxLength(ServiceReminder.TypeMaxLength)
            .IsRequired();

        builder.Property(r => r.CustomLabel)
            .HasMaxLength(ServiceReminder.CustomLabelMaxLength);

        builder.Property(r => r.DueDate)
            .IsRequired();

        builder.Property(r => r.NotificationMethod)
            .HasMaxLength(ServiceReminder.NotificationMethodMaxLength)
            .IsRequired();

        builder.Property(r => r.Notes)
            .HasMaxLength(ServiceReminder.NotesMaxLength);

        builder.Property(r => r.Status)
            .HasMaxLength(ServiceReminder.StatusMaxLength)
            .IsRequired();

        builder.Property(r => r.CompletedAt);

        builder.Property(r => r.LastNotifiedAt);

        builder.Property(r => r.IsDemo)
            .HasDefaultValue(false);

        builder.Property(r => r.CreatedAtUtc)
            .IsRequired();

        builder.Property(r => r.UpdatedAtUtc);

        builder.HasIndex(r => r.ClientId);
        builder.HasIndex(r => r.VehicleId);
        builder.HasIndex(r => r.DueDate);
        builder.HasIndex(r => r.Status);
    }
}

