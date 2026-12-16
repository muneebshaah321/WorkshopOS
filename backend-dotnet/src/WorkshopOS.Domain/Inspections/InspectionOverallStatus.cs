namespace WorkshopOS.Domain.Inspections;

/// <summary>
/// Overall inspection outcome, computed from the checklist: any failed item
/// makes the inspection fail; otherwise any "attention" item makes it need
/// attention; otherwise, if everything assessed passed, it passes; otherwise
/// it is still pending. Exchanged with the frontend as the lowercase codes
/// "pending" / "pass" / "attention" / "fail".
/// </summary>
public enum InspectionOverallStatus
{
    Pending = 0,
    Pass = 1,
    Attention = 2,
    Fail = 3,
}

public static class InspectionOverallStatusMapper
{
    public static string ToCode(this InspectionOverallStatus status) => status switch
    {
        InspectionOverallStatus.Pass => "pass",
        InspectionOverallStatus.Attention => "attention",
        InspectionOverallStatus.Fail => "fail",
        _ => "pending",
    };

    public static bool TryFromCode(string? code, out InspectionOverallStatus status)
    {
        switch ((code ?? string.Empty).Trim().ToLowerInvariant())
        {
            case "pass":
            case "ok":
            case "good":
            case "green":
                status = InspectionOverallStatus.Pass;
                return true;
            case "attention":
            case "needs attention":
            case "warning":
            case "yellow":
                status = InspectionOverallStatus.Attention;
                return true;
            case "fail":
            case "failed":
            case "red":
                status = InspectionOverallStatus.Fail;
                return true;
            case "pending":
            case "":
                status = InspectionOverallStatus.Pending;
                return true;
            default:
                status = InspectionOverallStatus.Pending;
                return false;
        }
    }
}
