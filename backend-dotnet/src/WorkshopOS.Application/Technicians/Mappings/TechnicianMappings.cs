using WorkshopOS.Application.Technicians.DTOs;
using WorkshopOS.Application.Technicians.Workflow;
using WorkshopOS.Domain.Technicians;

namespace WorkshopOS.Application.Technicians.Mappings;

internal static class TechnicianMappings
{
    /// <summary>
    /// Maps a technician, optionally with the workload numbers for the same
    /// period. Without them the list still renders; the columns read zero.
    /// </summary>
    public static TechnicianDto ToDto(
        this Technician technician,
        WorkloadCounts workload = default) => new(
        technician.Id,
        technician.Name,
        technician.Email,
        technician.Phone,
        technician.Designation,
        technician.Speciality,
        technician.IsHourlyPaid,
        technician.HourlyRate,
        technician.Status.ToLabel(),
        technician.IsActive,
        technician.JoinedDate,
        workload.AssignedJobs,
        workload.OpenJobs,
        workload.LoggedMinutes,
        HoursFrom(workload.LoggedMinutes),
        technician.LabourValueFor(workload.LoggedMinutes),
        technician.CreatedAtUtc,
        technician.UpdatedAtUtc);

    public static decimal HoursFrom(int minutes) =>
        Math.Round(minutes / 60m, 2, MidpointRounding.AwayFromZero);
}
