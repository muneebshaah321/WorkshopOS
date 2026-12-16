using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.WorkOrders;
using Technician = WorkshopOS.Domain.Technicians.Technician;

namespace WorkshopOS.Application.Technicians.Workflow;

/// <summary>Per-technician job and hour counts used to fill the list columns.</summary>
public readonly record struct WorkloadCounts(int AssignedJobs, int OpenJobs, int LoggedMinutes);

/// <summary>
/// Turns raw job assignments and time totals into per-technician workload.
///
/// The awkward part is history: legacy records wrote a display name into the
/// technician column instead of a key ("Alex Morgan" where new rows hold
/// "emp_1"), so both spellings are resolved against the technicians actually
/// being listed. Without that, a technician's open jobs silently vanish from
/// their row — and the delete guard would let them be removed while still
/// holding work.
/// </summary>
internal static class TechnicianWorkload
{
    public static Dictionary<string, WorkloadCounts> ForTechnicians(
        IReadOnlyCollection<Technician> technicians,
        IReadOnlyCollection<WorkOrderAssignment> assignments,
        IReadOnlyCollection<TechnicianTimeTotals> totals)
    {
        var byId = new HashSet<string>(
            technicians.Select(technician => technician.Id),
            StringComparer.OrdinalIgnoreCase);

        var idByName = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        foreach (var technician in technicians)
        {
            idByName.TryAdd(technician.Name, technician.Id);
        }

        var counts = technicians.ToDictionary(
            technician => technician.Id,
            _ => default(WorkloadCounts),
            StringComparer.OrdinalIgnoreCase);

        foreach (var assignment in assignments)
        {
            if (!TryResolve(assignment.TechnicianId, assignment.TechnicianName, byId, idByName, out var technicianId))
            {
                continue;
            }

            var current = counts[technicianId];

            counts[technicianId] = current with
            {
                AssignedJobs = current.AssignedJobs + 1,
                OpenJobs = assignment.IsOpen ? current.OpenJobs + 1 : current.OpenJobs,
            };
        }

        foreach (var total in totals)
        {
            if (!TryResolve(total.TechnicianId, null, byId, idByName, out var technicianId))
            {
                continue;
            }

            var current = counts[technicianId];

            counts[technicianId] = current with
            {
                LoggedMinutes = current.LoggedMinutes + total.TotalMinutes,
            };
        }

        return counts;
    }

    /// <summary>
    /// Jobs still assigned to one person, matched by key or by the display
    /// name a legacy row wrote into the technician column.
    /// </summary>
    public static int CountAssignmentsFor(
        string technicianId,
        string? technicianName,
        IEnumerable<WorkOrderAssignment> assignments)
    {
        var id = technicianId.Trim();
        var name = (technicianName ?? string.Empty).Trim();

        return assignments.Count(assignment =>
            MatchesId(assignment.TechnicianId, id) || MatchesName(assignment.TechnicianName, name));
    }

    /// <summary>
    /// Open jobs still assigned to one person. This is the server half of
    /// "cannot delete a technician with assigned work".
    /// </summary>
    public static int CountOpenAssignmentsFor(
        string technicianId,
        string? technicianName,
        IEnumerable<WorkOrderAssignment> assignments) =>
        assignments.Count(assignment => assignment.IsOpen && MatchesAssignment(assignment, technicianId, technicianName));

    private static bool MatchesAssignment(WorkOrderAssignment assignment, string technicianId, string? technicianName)
    {
        var id = technicianId.Trim();
        var name = (technicianName ?? string.Empty).Trim();

        return MatchesId(assignment.TechnicianId, id) || MatchesName(assignment.TechnicianName, name);
    }

    private static bool MatchesId(string? candidate, string id) =>
        !string.IsNullOrWhiteSpace(candidate)
            && string.Equals(candidate.Trim(), id, StringComparison.OrdinalIgnoreCase);

    private static bool MatchesName(string? candidate, string name) =>
        name.Length > 0
            && !string.IsNullOrWhiteSpace(candidate)
            && string.Equals(candidate.Trim(), name, StringComparison.OrdinalIgnoreCase);

    private static bool TryResolve(
        string? technicianId,
        string? technicianName,
        HashSet<string> byId,
        Dictionary<string, string> idByName,
        out string resolved)
    {
        var id = (technicianId ?? string.Empty).Trim();

        if (id.Length > 0 && byId.Contains(id))
        {
            resolved = id;
            return true;
        }

        var name = (technicianName ?? string.Empty).Trim();

        if (name.Length > 0 && idByName.TryGetValue(name, out var matched))
        {
            resolved = matched;
            return true;
        }

        resolved = string.Empty;
        return false;
    }
}
