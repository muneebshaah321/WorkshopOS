using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class EmailOtpConfiguration : IEntityTypeConfiguration<EmailOtp>
{
    public void Configure(EntityTypeBuilder<EmailOtp> builder)
    {
        builder.ToTable("email_otps");

        builder.HasKey(o => o.Id);
        builder.Property(o => o.Id)
            .HasMaxLength(64)
            .ValueGeneratedNever();

        builder.Property(o => o.Email)
            .HasMaxLength(EmailOtp.EmailMaxLength)
            .IsRequired();

        builder.Property(o => o.Code)
            .HasMaxLength(EmailOtp.CodeMaxLength)
            .IsRequired();

        builder.Property(o => o.Purpose)
            .HasMaxLength(EmailOtp.PurposeMaxLength)
            .IsRequired();

        builder.Property(o => o.ExpiresAtUtc).IsRequired();
        builder.Property(o => o.IsUsed).IsRequired();
        builder.Property(o => o.CreatedAtUtc).IsRequired();

        builder.HasIndex(o => o.Email);
        builder.HasIndex(o => new { o.Email, o.Purpose });
    }
}

