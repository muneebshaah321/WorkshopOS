using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Appointments;

/// <summary>
/// Aggregate root of the Appointments module: a service visit booked for one
/// of a client's vehicles. Mirrors the Appointments UI — sequence reference,
/// service, schedule, technician, priority, workflow status and the reported
/// problem. The client/vehicle are referenced by identity (cross-aggregate
/// reference); their display names are snapshotted so lists read without
/// joins, exactly like the frontend model.
/// </summary>
public class Appointment : Entity, IAggregateRoot
{
    public const int SequenceNumberMaxLength = 24;
    public const int ServiceMaxLength = 120;
    public const int ProblemMaxLength = 1000;
    public const int NotesMaxLength = 1000;
    public const int TechnicianIdMaxLength = 64;
    public const int TechnicianNameMaxLength = 100;
    public const int ClientNameMaxLength = 140;
    public const int VehicleNameMaxLength = 200;

    public const int MinDurationMinutes = 15;
    public const int MaxDurationMinutes = 480;
    public const int DefaultDurationMinutes = 60;

    public string SequenceNumber { get; private set; } = default!;
    public Guid ClientId { get; private set; }
    public string ClientName { get; private set; } = default!;
    public Guid VehicleId { get; private set; }
    public string VehicleName { get; private set; } = default!;
    public string Service { get; private set; } = default!;
    public DateTime? ScheduledAtUtc { get; private set; }
    public int DurationMinutes { get; private set; }
    public string? TechnicianId { get; private set; }
    public string? TechnicianName { get; private set; }
    public AppointmentPriority Priority { get; private set; }
    public AppointmentStatus Status { get; private set; }
    public string Problem { get; private set; } = default!;
    public string? Notes { get; private set; }
    public bool IsDemo { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Appointment()
    {
        // Required by EF Core for materialisation.
    }

    public Appointment(
        string sequenceNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        string service,
        DateTime? scheduledAtUtc,
        int durationMinutes,
        string? technicianId,
        string? technicianName,
        AppointmentPriority priority,
        AppointmentStatus status,
        string problem,
        string? notes,
        bool isDemo)
    {
        SetDetails(
            sequenceNumber, clientId, clientName, vehicleId, vehicleName, service,
            scheduledAtUtc, durationMinutes, technicianId, technicianName, priority, problem, notes, isDemo);
        Status = status;
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Replaces the appointment's editable details (including status — the UI edit form allows any status).</summary>
    public void UpdateDetails(
        string service,
        DateTime? scheduledAtUtc,
        int durationMinutes,
        string? technicianId,
        string? technicianName,
        AppointmentPriority priority,
        AppointmentStatus status,
        string problem,
        string? notes,
        bool isDemo)
    {
        SetDetails(
            SequenceNumber, ClientId, ClientName, VehicleId, VehicleName, service,
            scheduledAtUtc, durationMinutes, technicianId, technicianName, priority, problem, notes, isDemo);
        Status = status;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Quick-action status change (Confirm → Check In → Start → Complete).
    /// Terminal states (Completed, Cancelled, No Show) are locked.
    /// </summary>
    public void ChangeStatus(AppointmentStatus target)
    {
        if (AppointmentStatusMapper.IsTerminal(Status))
        {
            throw new DomainException(
                $"Appointment {SequenceNumber} is already '{Status.ToLabel()}' — its status can no longer change.");
        }

        Status = target;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    private void SetDetails(
        string sequenceNumber,
        Guid clientId,
        string clientName,
        Guid vehicleId,
        string vehicleName,
        string service,
        DateTime? scheduledAtUtc,
        int durationMinutes,
        string? technicianId,
        string? technicianName,
        AppointmentPriority priority,
        string problem,
        string? notes,
        bool isDemo)
    {
        SequenceNumber = Guard.NotNullOrWhiteSpace(sequenceNumber, "Sequence number", SequenceNumberMaxLength);

        if (clientId == Guid.Empty)
        {
            throw new DomainException("An appointment must reference a client.");
        }

        if (vehicleId == Guid.Empty)
        {
            throw new DomainException("An appointment must reference a vehicle.");
        }

        ClientId = clientId;
        ClientName = Guard.NotNullOrWhiteSpace(clientName, "Client name", ClientNameMaxLength);
        VehicleId = vehicleId;
        VehicleName = Guard.NotNullOrWhiteSpace(vehicleName, "Vehicle name", VehicleNameMaxLength);
        Service = Guard.NotNullOrWhiteSpace(service, "Service", ServiceMaxLength);
        ScheduledAtUtc = scheduledAtUtc?.ToUniversalTime();

        if (durationMinutes < MinDurationMinutes || durationMinutes > MaxDurationMinutes)
        {
            throw new DomainException($"Duration must be between {MinDurationMinutes} and {MaxDurationMinutes} minutes.");
        }

        DurationMinutes = durationMinutes;
        TechnicianId = Guard.Optional(technicianId, TechnicianIdMaxLength);
        TechnicianName = Guard.Optional(technicianName, TechnicianNameMaxLength);
        Priority = priority;
        Problem = Guard.NotNullOrWhiteSpace(problem, "Problem", ProblemMaxLength);
        Notes = Guard.Optional(notes, NotesMaxLength);
        IsDemo = isDemo;
    }
}
