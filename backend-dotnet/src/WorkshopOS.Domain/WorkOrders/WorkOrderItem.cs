using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.WorkOrders;

/// <summary>
/// One job line of a work order (part of the WorkOrder aggregate, persisted
/// as a JSON column). Mirrors the Work Orders UI's item grid: name, quantity
/// and unit price, with the extended total computed and stored per line.
/// </summary>
public sealed class WorkOrderItem
{
    public const int NameMaxLength = 300;
    public const decimal MaxQuantity = 100_000m;

    public string Name { get; private set; } = default!;
    public decimal Quantity { get; private set; }
    public decimal Price { get; private set; }

    private WorkOrderItem()
    {
        // Required by serialisers / EF materialisation.
    }

    public WorkOrderItem(string name, decimal quantity, decimal price)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Item name", NameMaxLength);

        if (quantity <= 0 || quantity > MaxQuantity)
        {
            throw new DomainException("Item quantity must be greater than zero.");
        }

        if (price < 0)
        {
            throw new DomainException("Item price cannot be negative.");
        }

        Quantity = Math.Round(quantity, 2);
        Price = Math.Round(price, 2);
    }

    /// <summary>Extended amount for this item, rounded to 2 decimals like the frontend's round2().</summary>
    public decimal TotalPrice => Math.Round(Quantity * Price, 2, MidpointRounding.AwayFromZero);
}
