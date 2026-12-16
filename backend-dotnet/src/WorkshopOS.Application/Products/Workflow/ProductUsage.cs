using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Products;
using WorkshopOS.Domain.WorkOrders;

namespace WorkshopOS.Application.Products.Workflow;

/// <summary>
/// Answers "is this product still in use?" for the deletion guard.
///
/// Job lines and estimate lines were designed before products had keys of
/// their own, so a line carries a description rather than a product id —
/// "Premium Ceramic Brake Pads (Front Set)" is the reference. Matching a
/// catalogue entry against that text means comparing on the names the item is
/// actually printed under: its own name, its SKU and its barcode, in that
/// order of confidence. A line that mentions none of them is not this product,
/// and documents that have finished (completed, cancelled, declined) no longer
/// need it.
///
/// A later Purchases module plugs its own open-order line count into the same
/// guard without changing anything here.
/// </summary>
internal static class ProductUsage
{
    /// <summary>Open work orders and live estimates whose lines name the product.</summary>
    public static async Task<int> CountReferencingDocumentsAsync(
        Product product,
        IWorkOrderRepository workOrderRepository,
        IEstimateRepository estimateRepository,
        CancellationToken cancellationToken)
    {
        var workOrders = await PageAllWorkOrdersAsync(workOrderRepository, cancellationToken);
        var estimates = await estimateRepository.GetAllAsync(cancellationToken);

        var jobCards = workOrders.Count(workOrder =>
            !WorkOrderStatusMapper.IsTerminal(workOrder.Status)
            && workOrder.Items.Any(item => Mentions(item.Name, product)));

        // An approved estimate has already become a work order, which is
        // counted above; a declined one is history. What is left is quoting
        // the part right now.
        var quotes = estimates.Count(estimate =>
            estimate.Status is EstimateStatus.Draft or EstimateStatus.Pending or EstimateStatus.Sent
            && estimate.Lines.Any(line => Mentions(line.Description, product)));

        return jobCards + quotes;
    }

    private const int ScanPageSize = 500;

    private static async Task<IReadOnlyList<WorkOrder>> PageAllWorkOrdersAsync(
        IWorkOrderRepository workOrderRepository,
        CancellationToken cancellationToken)
    {
        var collected = new List<WorkOrder>();

        for (var page = 1; ; page++)
        {
            var (items, totalCount) = await workOrderRepository.GetPagedAsync(
                null, null, null, null, page, ScanPageSize, cancellationToken);

            collected.AddRange(items);

            if (collected.Count >= totalCount || items.Count == 0)
            {
                break;
            }
        }

        return collected;
    }

    /// <summary>
    /// True when a job line's text is this product. Quantity-only differences
    /// ("Oil Filter x2") do not break the match because the description holds
    /// the name, not the arithmetic.
    /// </summary>
    private static bool Mentions(string? lineDescription, Product product)
    {
        var text = (lineDescription ?? string.Empty).Trim();

        if (text.Length == 0)
        {
            return false;
        }

        return Contains(text, product.Name)
            || Contains(text, product.Sku)
            || Contains(text, product.Barcode)
            || Contains(text, product.PartNumber);
    }

    private static bool Contains(string haystack, string? needle) =>
        !string.IsNullOrWhiteSpace(needle)
            && haystack.Contains(needle.Trim(), StringComparison.OrdinalIgnoreCase);
}
