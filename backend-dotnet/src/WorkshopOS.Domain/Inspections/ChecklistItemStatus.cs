namespace WorkshopOS.Domain.Inspections;

/// <summary>
/// Result recorded for one checklist item. Persisted (and exchanged with the
/// frontend) as the lowercase codes "pass" / "attention" / "fail" / "na",
/// with the empty string meaning "not yet assessed".
/// </summary>
public enum ChecklistItemStatus
{
    NotAssessed = 0,
    Pass = 1,
    Attention = 2,
    Fail = 3,
    NotApplicable = 4,
}

public static class ChecklistItemStatusMapper
{
    public static string ToCode(this ChecklistItemStatus status) => status switch
    {
        ChecklistItemStatus.Pass => "pass",
        ChecklistItemStatus.Attention => "attention",
        ChecklistItemStatus.Fail => "fail",
        ChecklistItemStatus.NotApplicable => "na",
        _ => string.Empty,
    };

    public static bool TryFromCode(string? code, out ChecklistItemStatus status)
    {
        switch ((code ?? string.Empty).Trim().ToLowerInvariant())
        {
            case "":
                status = ChecklistItemStatus.NotAssessed;
                return true;
            case "pass":
            case "ok":
            case "good":
            case "green":
                status = ChecklistItemStatus.Pass;
                return true;
            case "attention":
            case "needs attention":
            case "warning":
            case "yellow":
                status = ChecklistItemStatus.Attention;
                return true;
            case "fail":
            case "failed":
            case "red":
                status = ChecklistItemStatus.Fail;
                return true;
            case "na":
            case "n/a":
            case "-":
                status = ChecklistItemStatus.NotApplicable;
                return true;
            default:
                status = ChecklistItemStatus.NotAssessed;
                return false;
        }
    }

    public static ChecklistItemStatus FromCode(string? code)
    {
        if (TryFromCode(code, out var status))
        {
            return status;
        }

        throw new Domain.Inspections.ChecklistItemStatusException(code);
    }
}

/// <summary>Thrown when a checklist item carries a status code that is not recognised.</summary>
public sealed class ChecklistItemStatusException : WorkshopOS.Domain.Common.DomainException
{
    public ChecklistItemStatusException(string? code)
        : base($"'{code}' is not a valid checklist status (use pass, attention, fail or na).")
    {
    }
}
