using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Clients.ValueObjects;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the Client aggregate root. Email is a converted,
/// nullable value object: empty emails are stored as NULL so MySQL's unique
/// index (which ignores NULLs) only enforces uniqueness for clients that
/// actually have an email address — matching the form, where email is
/// optional.
/// </summary>
internal sealed class ClientConfiguration : IEntityTypeConfiguration<Client>
{
    public void Configure(EntityTypeBuilder<Client> builder)
    {
        builder.ToTable("clients");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(c => c.Name)
            .HasColumnName("name")
            .HasMaxLength(Client.NameMaxLength)
            .IsRequired();

        builder.Property(c => c.Phone)
            .HasColumnName("phone")
            .HasMaxLength(Client.PhoneMaxLength)
            .IsRequired();

        builder
            .Property(c => c.Email)
            .HasColumnName("email")
            .HasConversion(
                email => email == null ? null : email.Value,
                value => string.IsNullOrWhiteSpace(value) ? null : EmailAddress.FromPersistence(value),
                new ValueComparer<EmailAddress?>(
                    (a, b) => a == null ? b == null : (b != null && a.Value == b.Value),
                    a => a == null ? 0 : a.Value.GetHashCode(),
                    a => a))
            .HasMaxLength(254)
            .IsRequired(false);

        builder.HasIndex(c => c.Email)
            .IsUnique()
            .HasDatabaseName("ix_clients_email_unique");

        builder.Property(c => c.Country)
            .HasColumnName("country")
            .HasMaxLength(Client.CountryMaxLength)
            .IsRequired();

        builder.Property(c => c.City)
            .HasColumnName("city")
            .HasMaxLength(Client.CityMaxLength)
            .IsRequired(false);

        builder.Property(c => c.Address)
            .HasColumnName("address")
            .HasMaxLength(Client.AddressMaxLength)
            .IsRequired(false);

        builder.Property(c => c.Notes)
            .HasColumnName("notes")
            .HasMaxLength(Client.NotesMaxLength);

        builder.Property(c => c.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(c => c.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        // Vehicles live in a private field; EF must use the field, not the
        // read-only wrapper property, to populate the collection.
        builder.Navigation(c => c.Vehicles)
            .UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.Navigation(c => c.Vehicles)
            .AutoInclude(false);
    }
}
