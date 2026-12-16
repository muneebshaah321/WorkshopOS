using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Companies;

public class Company : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 150;
    public const int WorkshopNameMaxLength = 150;
    public const int EmailMaxLength = 150;
    public const int PhoneMaxLength = 40;
    public const int AddressMaxLength = 300;
    public const int CityMaxLength = 100;
    public const int CountryMaxLength = 100;
    public const int StatusMaxLength = 40;
    public const int PlanMaxLength = 50;

    public string Name { get; private set; } = default!;
    public string? WorkshopName { get; private set; }
    public string? Email { get; private set; }
    public string? Phone { get; private set; }
    public string? Address { get; private set; }
    public string? City { get; private set; }
    public string? Country { get; private set; }
    public string Status { get; private set; } = "active";
    public string Plan { get; private set; } = "Pro";
    public int UserCount { get; private set; } = 1;
    public int MaxUsers { get; private set; } = 15;
    public string? OwnerName { get; private set; }
    public string? OwnerEmail { get; private set; }
    public DateTime? ExpiresAt { get; private set; }
    public bool IsDemo { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Company() { }

    public Company(
        string? id,
        string name,
        string? workshopName = null,
        string? email = null,
        string? phone = null,
        string? address = null,
        string? city = null,
        string? country = null,
        string? status = "active",
        string? plan = "Pro",
        int userCount = 1,
        int maxUsers = 15,
        string? ownerName = null,
        string? ownerEmail = null,
        DateTime? expiresAt = null,
        bool isDemo = false)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Company id cannot exceed {IdMaxLength} characters.");
        Name = Guard.NotNullOrWhiteSpace(name, "Company name", NameMaxLength);
        WorkshopName = string.IsNullOrWhiteSpace(workshopName) ? null : workshopName.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        City = string.IsNullOrWhiteSpace(city) ? null : city.Trim();
        Country = string.IsNullOrWhiteSpace(country) ? null : country.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "active" : status.Trim().ToLowerInvariant();
        Plan = string.IsNullOrWhiteSpace(plan) ? "Pro" : plan.Trim();
        UserCount = Math.Max(1, userCount);
        MaxUsers = Math.Max(1, maxUsers);
        OwnerName = string.IsNullOrWhiteSpace(ownerName) ? null : ownerName.Trim();
        OwnerEmail = string.IsNullOrWhiteSpace(ownerEmail) ? null : ownerEmail.Trim().ToLowerInvariant();
        ExpiresAt = expiresAt ?? DateTime.UtcNow.AddYears(2);
        IsDemo = isDemo;
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void UpdateSubscription(string plan, string status, DateTime? expiresAt, int maxUsers)
    {
        Plan = Guard.NotNullOrWhiteSpace(plan, "Plan", PlanMaxLength);
        Status = Guard.NotNullOrWhiteSpace(status, "Status", StatusMaxLength).ToLowerInvariant();
        if (expiresAt.HasValue) ExpiresAt = expiresAt.Value;
        MaxUsers = Math.Max(1, maxUsers);
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void SetUserCount(int count)
    {
        UserCount = Math.Max(1, count);
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

