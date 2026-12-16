namespace WorkshopOS.Application.Technicians.DTOs;

/// <summary>
/// A technician as the workshop screens consume it: the profile the form
/// edits, plus the workload the list and detail views show. Jobs and hours
/// are aggregated server-side so a technician page no longer has to download
/// every work order and time entry in the shop.
/// </summary>
public sealed record TechnicianDto(
    string Id,
    string Name,
    string? Email,
    string Phone,
    string Designation,
    string? Speciality,
    bool IsHourlyPaid,
    decimal HourlyRate,
    string Status,
    bool IsActive,
    DateOnly? JoinedDate,
    int AssignedJobs,
    int OpenJobs,
    int LoggedMinutes,
    decimal LoggedHours,
    decimal EstimatedLabourValue,
    DateTime CreatedAt,
    DateTime? UpdatedAt);

/// <summary>Counts behind the Technicians page stat cards.</summary>
public sealed record TechnicianStatsDto(
    int Total,
    int Active,
    int Inactive,
    int HourlyPaid,
    int OpenJobAssignments,
    int TotalLoggedMinutes,
    decimal TotalLoggedHours,
    int OpenClockSessions);

/// <summary>
/// Everything one technician is carrying right now: open jobs, hours logged
/// over a period, and the labour those hours are worth at their rate.
/// </summary>
public sealed record TechnicianWorkloadDto(
    string TechnicianId,
    string Name,
    bool IsHourlyPaid,
    decimal HourlyRate,
    int AssignedJobs,
    int OpenJobs,
    int LoggedMinutes,
    decimal LoggedHours,
    decimal EstimatedLabourValue,
    int OvertimeMinutes,
    bool IsClockedIn,
    DateTime? ClockedInSince);
