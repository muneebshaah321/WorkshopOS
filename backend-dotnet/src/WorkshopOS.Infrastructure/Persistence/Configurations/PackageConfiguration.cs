using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Packages;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

internal sealed class PackageConfiguration : IEntityTypeConfiguration<Package>
{
    private static readonly ValueConverter<List<string>, string> ItemIdsConverter = new(
        ids => JsonPersistence.Serialize(ids),
        json => JsonPersistence.DeserializeList<string>(json));

    private static readonly ValueComparer<List<string>> ItemIdsComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    public void Configure(EntityTypeBuilder<Package> builder)
    {
        builder.ToTable("packages");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id)
            .HasColumnName("id")
            .HasMaxLength(Package.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(p => p.Name)
            .HasColumnName("name")
            .HasMaxLength(Package.NameMaxLength)
            .IsRequired();

        builder.Property(p => p.TotalPrice)
            .HasColumnName("total_price")
            .HasColumnType("decimal(12,2)")
            .IsRequired();

        builder.Property(p => p.Description)
            .HasColumnName("description")
            .HasMaxLength(Package.DescriptionMaxLength);

        builder.Property<List<string>>("PersistedItemIds")
            .HasColumnName("item_ids")
            .HasColumnType("longtext")
            .HasConversion(ItemIdsConverter)
            .Metadata.SetValueComparer(ItemIdsComparer);

        builder.Property(p => p.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(p => p.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        builder.HasIndex(p => p.Name);
    }
}

