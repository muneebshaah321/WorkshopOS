using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.ActivityLogs;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class ActivityLogConfiguration : IEntityTypeConfiguration<ActivityLog>
{
    public void Configure(EntityTypeBuilder<ActivityLog> builder)
    {
        builder.ToTable("activity_logs");

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id)
            .HasMaxLength(ActivityLog.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(a => a.User)
            .HasMaxLength(ActivityLog.UserMaxLength)
            .IsRequired();

        builder.Property(a => a.Action)
            .HasMaxLength(ActivityLog.ActionMaxLength)
            .IsRequired();

        builder.Property(a => a.Details)
            .HasMaxLength(ActivityLog.DetailsMaxLength)
            .IsRequired();

        builder.Property(a => a.Ip)
            .HasMaxLength(ActivityLog.IpMaxLength);

        builder.Property(a => a.CreatedAtUtc)
            .IsRequired();

        builder.HasIndex(a => a.CreatedAtUtc);
        builder.HasIndex(a => a.Action);
    }
}

