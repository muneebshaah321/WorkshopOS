using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users");

        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id)
            .HasMaxLength(User.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(u => u.Name)
            .HasMaxLength(User.NameMaxLength)
            .IsRequired();

        builder.Property(u => u.Email)
            .HasMaxLength(User.EmailMaxLength)
            .IsRequired();

        builder.Property(u => u.PasswordHash)
            .IsRequired();

        builder.Property(u => u.Role)
            .HasMaxLength(User.RoleMaxLength)
            .IsRequired();

        builder.Property(u => u.Phone)
            .HasMaxLength(User.PhoneMaxLength);

        builder.Property(u => u.Status)
            .HasMaxLength(User.StatusMaxLength)
            .IsRequired();

        builder.Property(u => u.CompanyId)
            .HasMaxLength(User.CompanyIdMaxLength);

        builder.Property(u => u.CompanyName)
            .HasMaxLength(User.CompanyNameMaxLength);

        builder.Property(u => u.PermissionsJson)
            .HasColumnType("longtext");

        builder.Property(u => u.IsDemo)
            .HasDefaultValue(false);

        builder.Property(u => u.CreatedAtUtc)
            .IsRequired();

        builder.Property(u => u.UpdatedAtUtc);

        builder.HasIndex(u => u.Email).IsUnique();
        builder.HasIndex(u => u.CompanyId);
        builder.HasIndex(u => u.Role);
    }
}

