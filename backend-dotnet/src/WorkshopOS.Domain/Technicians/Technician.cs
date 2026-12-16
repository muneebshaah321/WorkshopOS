using WorkshopOS.Domain.Clients.ValueObjects;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Technicians;

/// <summary>
/// Aggregate root of the Technicians module (the UI calls it "Technicians",
/// the API keeps the frontend's historical <c>/employees</c> path). A
/// technician is a workshop resource, not a login: users and roles live in
/// their own module, and everything that assigns work to a person —
/// appointments, inspections, work orders, job cards, time entries — points
/// at this record by its string key.
///
/// Rules that used to live only in the form now live here: a phone number is
/// mandatory and must hold 8–15 digits, an e-mail must be well-formed when
/// present, and hourly-paid technicians must carry a rate above zero. The
/// designation list the UI offers is a convenience only — legacy records hold
/// free-text titles ("Lead Master Technician"), so the field stays open text.
/// </summary>
public class Technician : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 140;
    public const int EmailMaxLength = 254;
    public const int PhoneMaxLength = 32;
    public const int DesignationMaxLength = 100;
    public const int SpecialityMaxLength = 120;
    public const int MinPhoneDigits = 8;
    public const int MaxPhoneDigits = 15;
    public const decimal MaxHourlyRate = 100_000m;

    /// <summary>Designation assumed when the form leaves it blank.</summary>
    public const string DefaultDesignation = "Mechanic";

    public string Name { get; private set; } = default!;
    public string? Email { get; private set; }
    public string Phone { get; private set; } = default!;
    public string Designation { get; private set; } = default!;
    public string? Speciality { get; private set; }

    /// <summary>True when pay is calculated from hours worked (the UI's "Hourly paid" flag).</summary>
    public bool IsHourlyPaid { get; private set; }

    public decimal HourlyRate { get; private set; }
    public TechnicianStatus Status { get; private set; }

    /// <summary>Optional hire date; the create form never supplies one.</summary>
    public DateOnly? JoinedDate { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Technician()
    {
        // Required by EF Core for materialisation.
    }

    public Technician(
        string? id,
        string name,
        string? email,
        string phone,
        string? designation,
        string? speciality,
        bool isHourlyPaid,
        decimal hourlyRate,
        string? status,
        DateOnly? joinedDate)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(
            Id.Length <= IdMaxLength,
            $"Technician id cannot exceed {IdMaxLength} characters.");

        ApplyDetails(name, email, phone, designation, speciality, isHourlyPaid, hourlyRate, joinedDate);
        Status = TechnicianStatusMapper.FromLabelOrDefault(status);
        CreatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>
    /// Replaces the profile as submitted by the edit form. Status is handled
    /// separately (<see cref="ChangeStatus"/>) so a plain profile save cannot
    /// silently reopen or retire a technician.
    /// </summary>
    public void UpdateDetails(
        string name,
        string? email,
        string phone,
        string? designation,
        string? speciality,
        bool isHourlyPaid,
        decimal hourlyRate,
        DateOnly? joinedDate)
    {
        ApplyDetails(name, email, phone, designation, speciality, isHourlyPaid, hourlyRate, joinedDate);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Activate / retire from the list page's quick actions.</summary>
    public void ChangeStatus(string? status)
    {
        Status = TechnicianStatusMapper.ParseRequired(status);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public bool IsActive => Status == TechnicianStatus.Active;

    /// <summary>
    /// Labour cost of the hours a technician has worked. Only hourly-paid
    /// technicians are valued by time; salaried staff show no per-hour cost,
    /// which is what the UI's "Est. labour value" card does.
    /// </summary>
    public decimal LabourValueFor(int minutes) =>
        IsHourlyPaid && HourlyRate > 0m
            ? Math.Round(HourlyRate * minutes / 60m, 2, MidpointRounding.AwayFromZero)
            : 0m;

    private void ApplyDetails(
        string name,
        string? email,
        string phone,
        string? designation,
        string? speciality,
        bool isHourlyPaid,
        decimal hourlyRate,
        DateOnly? joinedDate)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Full name", NameMaxLength);
        Phone = ValidatePhone(phone);
        Email = EmailAddress.CreateOptional(email)?.Value;
        Speciality = Guard.Optional(speciality, SpecialityMaxLength);
        Designation = DesignationFrom(designation);
        JoinedDate = joinedDate;

        Guard.AggregateShouldSatisfy(hourlyRate <= MaxHourlyRate, $"Hourly rate cannot exceed {MaxHourlyRate:0.##}.");

        if (isHourlyPaid)
        {
            Guard.AggregateShouldSatisfy(
                hourlyRate > 0m,
                "Enter an hourly rate greater than 0 for hourly-paid technicians.");
        }
        else
        {
            Guard.NonNegative(hourlyRate, "Hourly rate");
        }

        IsHourlyPaid = isHourlyPaid;
        HourlyRate = decimal.Round(hourlyRate, 2, MidpointRounding.AwayFromZero);
    }

    private static string ValidatePhone(string? phone)
    {
        var trimmed = Guard.NotNullOrWhiteSpace(phone, "Phone number", PhoneMaxLength);
        var digits = CountDigits(trimmed);

        Guard.AggregateShouldSatisfy(
            digits is >= MinPhoneDigits and <= MaxPhoneDigits,
            "Please enter a valid phone number with country code (8–15 digits).");

        return trimmed;
    }

    private static string DesignationFrom(string? designation)
    {
        var trimmed = (designation ?? string.Empty).Trim();

        Guard.AggregateShouldSatisfy(
            trimmed.Length <= DesignationMaxLength,
            $"Designation cannot exceed {DesignationMaxLength} characters.");

        return trimmed.Length == 0 ? DefaultDesignation : trimmed;
    }

    private static int CountDigits(string value)
    {
        var count = 0;

        foreach (var character in value)
        {
            if (char.IsDigit(character))
            {
                count++;
            }
        }

        return count;
    }
}
