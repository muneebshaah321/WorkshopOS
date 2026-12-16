using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using WorkshopOS.Domain.Products;
using WorkshopOS.Infrastructure.Persistence.Json;

namespace WorkshopOS.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core mapping for the Product aggregate root.
/// </summary>
internal sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    private sealed record ProductComponentJson(string ProductId, decimal Quantity, string Kind);

    private static readonly ValueConverter<List<ProductComponent>, string> ComponentsConverter = new(
        components => JsonPersistence.Serialize(
            components.Select(c => new ProductComponentJson(c.ProductId, c.Quantity, c.Kind)).ToList()),
        json => JsonPersistence.DeserializeList<ProductComponentJson>(json)
            .Select(c => new ProductComponent(c.ProductId, c.Quantity, c.Kind))
            .ToList());

    private static readonly ValueComparer<List<ProductComponent>> ComponentsComparer = new(
        (a, b) => JsonPersistence.Serialize(a) == JsonPersistence.Serialize(b),
        v => JsonPersistence.Serialize(v).GetHashCode(StringComparison.Ordinal),
        v => v.ToList());

    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("products");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id)
            .HasColumnName("id")
            .HasMaxLength(Product.IdMaxLength)
            .ValueGeneratedNever();

        builder.Property(p => p.Name)
            .HasColumnName("name")
            .HasMaxLength(Product.NameMaxLength)
            .IsRequired();

        builder.Property(p => p.Sku)
            .HasColumnName("sku")
            .HasMaxLength(Product.SkuMaxLength);

        builder.Property(p => p.Barcode)
            .HasColumnName("barcode")
            .HasMaxLength(Product.BarcodeMaxLength);

        builder.Property(p => p.PartNumber)
            .HasColumnName("part_number")
            .HasMaxLength(Product.PartNumberMaxLength);

        builder.Property(p => p.Category)
            .HasColumnName("category")
            .HasMaxLength(Product.CategoryMaxLength)
            .IsRequired();

        builder.Property(p => p.Brand)
            .HasColumnName("brand")
            .HasMaxLength(Product.BrandMaxLength);

        builder.Property(p => p.Model)
            .HasColumnName("model")
            .HasMaxLength(Product.ModelMaxLength);

        builder.Property(p => p.Unit)
            .HasColumnName("unit")
            .HasMaxLength(Product.UnitMaxLength)
            .IsRequired();

        builder.Property(p => p.Type)
            .HasColumnName("type")
            .HasMaxLength(16)
            .HasConversion(
                t => t.ToLabel(),
                l => ProductTypeMapper.FromLabelOrDefault(l))
            .IsRequired();

        builder.Property(p => p.CostPrice)
            .HasColumnName("cost_price")
            .HasColumnType("decimal(12,2)")
            .IsRequired();

        builder.Property(p => p.SalePrice)
            .HasColumnName("sale_price")
            .HasColumnType("decimal(12,2)")
            .IsRequired();

        builder.Property(p => p.TaxPercentage)
            .HasColumnName("tax_percentage")
            .HasColumnType("decimal(5,2)")
            .IsRequired();

        builder.Property(p => p.StockQuantity)
            .HasColumnName("stock_quantity")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(p => p.MinimumStockLevel)
            .HasColumnName("minimum_stock_level")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(p => p.ReservedQuantity)
            .HasColumnName("reserved_quantity")
            .HasColumnType("decimal(12,3)")
            .IsRequired();

        builder.Property(p => p.Supplier)
            .HasColumnName("supplier")
            .HasMaxLength(Product.SupplierMaxLength);

        builder.Property(p => p.SupplierId)
            .HasColumnName("supplier_id")
            .HasMaxLength(Product.SupplierIdMaxLength);

        builder.Property(p => p.Description)
            .HasColumnName("description")
            .HasMaxLength(Product.DescriptionMaxLength);

        builder.Property(p => p.Notes)
            .HasColumnName("notes")
            .HasMaxLength(Product.NotesMaxLength);

        builder.Property(p => p.ImageUrl)
            .HasColumnName("image_url")
            .HasMaxLength(Product.ImageUrlMaxLength);

        builder.Property(p => p.IsStockAlertEnabled)
            .HasColumnName("is_stock_alert_enabled")
            .IsRequired();

        builder.Property<List<ProductComponent>>("PersistedComponents")
            .HasColumnName("components")
            .HasColumnType("longtext")
            .HasConversion(ComponentsConverter)
            .Metadata.SetValueComparer(ComponentsComparer);

        builder.Property(p => p.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(p => p.UpdatedAtUtc)
            .HasColumnName("updated_at_utc");

        builder.HasIndex(p => p.Name);
        builder.HasIndex(p => p.Category);
        builder.HasIndex(p => p.Sku);
        builder.HasIndex(p => p.Barcode);
    }
}

