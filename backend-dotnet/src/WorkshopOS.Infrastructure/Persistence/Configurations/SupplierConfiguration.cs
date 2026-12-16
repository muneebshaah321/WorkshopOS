using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Suppliers;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class SupplierConfiguration : IEntityTypeConfiguration<Supplier>
{
    public void Configure(EntityTypeBuilder<Supplier> builder)
    {
        builder.ToTable("suppliers");

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id)
            .HasMaxLength(Supplier.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(s => s.Name)
            .HasMaxLength(Supplier.NameMaxLength)
            .IsRequired();

        builder.Property(s => s.Company)
            .HasMaxLength(Supplier.CompanyMaxLength);

        builder.Property(s => s.Phone)
            .HasMaxLength(Supplier.PhoneMaxLength);

        builder.Property(s => s.Email)
            .HasMaxLength(Supplier.EmailMaxLength);

        builder.Property(s => s.Address)
            .HasMaxLength(Supplier.AddressMaxLength);

        builder.Property(s => s.Notes)
            .HasMaxLength(Supplier.NotesMaxLength);

        builder.Property(s => s.OutstandingAmount)
            .HasPrecision(18, 2)
            .HasDefaultValue(0m);

        builder.Property(s => s.IsDemo)
            .HasDefaultValue(false);

        builder.Property(s => s.CreatedAtUtc)
            .IsRequired();

        builder.Property(s => s.UpdatedAtUtc);

        builder.HasIndex(s => s.Name);
        builder.HasIndex(s => s.Email);
    }
}

