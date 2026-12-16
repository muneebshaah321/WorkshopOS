using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Companies;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class CompanyConfiguration : IEntityTypeConfiguration<Company>
{
    public void Configure(EntityTypeBuilder<Company> builder)
    {
        builder.ToTable("companies");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id)
            .HasMaxLength(Company.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(c => c.Name)
            .HasMaxLength(Company.NameMaxLength)
            .IsRequired();

        builder.Property(c => c.WorkshopName)
            .HasMaxLength(Company.WorkshopNameMaxLength);

        builder.Property(c => c.Email)
            .HasMaxLength(Company.EmailMaxLength);

        builder.Property(c => c.Phone)
            .HasMaxLength(Company.PhoneMaxLength);

        builder.Property(c => c.Address)
            .HasMaxLength(Company.AddressMaxLength);

        builder.Property(c => c.City)
            .HasMaxLength(Company.CityMaxLength);

        builder.Property(c => c.Country)
            .HasMaxLength(Company.CountryMaxLength);

        builder.Property(c => c.Status)
            .HasMaxLength(Company.StatusMaxLength)
            .IsRequired();

        builder.Property(c => c.Plan)
            .HasMaxLength(Company.PlanMaxLength)
            .IsRequired();

        builder.Property(c => c.UserCount).HasDefaultValue(1);
        builder.Property(c => c.MaxUsers).HasDefaultValue(15);

        builder.Property(c => c.OwnerName).HasMaxLength(150);
        builder.Property(c => c.OwnerEmail).HasMaxLength(150);

        builder.Property(c => c.ExpiresAt);
        builder.Property(c => c.IsDemo).HasDefaultValue(false);

        builder.Property(c => c.CreatedAtUtc).IsRequired();
        builder.Property(c => c.UpdatedAtUtc);

        builder.HasIndex(c => c.Name);
        builder.HasIndex(c => c.Status);
    }
}

