namespace WorkshopOS.Domain.Estimates;

/// <summary>
/// Estimate lifecycle as offered by the Estimates UI. The enum member names
/// match the frontend labels exactly, so ToString() round-trips them.
/// Approved and Declined are read-only terminal states: the estimate's
/// content can no longer be edited and the decision cannot be reversed.
/// </summary>
public enum EstimateStatus
{
    Draft = 0,
    Pending = 1,
    Sent = 2,
    Approved = 3,
    Declined = 4,
}

public static class EstimateStatusMapper
{
    private static readonly Dictionary<string, EstimateStatus> FromLabel = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Draft"] = EstimateStatus.Draft,
        ["Pending"] = EstimateStatus.Pending,
        ["Sent"] = EstimateStatus.Sent,
        ["Approved"] = EstimateStatus.Approved,
        ["Declined"] = EstimateStatus.Declined,
    };

    public static string ToLabel(this EstimateStatus status) => status.ToString();

    public static bool TryFromLabel(string? label, out EstimateStatus status)
    {
        if (label is not null && FromLabel.TryGetValue(label.Trim(), out var parsed))
        {
            status = parsed;
            return true;
        }

        status = EstimateStatus.Draft;
        return false;
    }

    public static bool IsReadOnly(EstimateStatus status) =>
        status is EstimateStatus.Approved or EstimateStatus.Declined;
}
