using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Users;

public class User : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 150;
    public const int EmailMaxLength = 150;
    public const int RoleMaxLength = 50;
    public const int PhoneMaxLength = 40;
    public const int StatusMaxLength = 40;
    public const int CompanyIdMaxLength = 64;
    public const int CompanyNameMaxLength = 150;

    public string Name { get; private set; } = default!;
    public string Email { get; private set; } = default!;
    public string PasswordHash { get; private set; } = default!;
    public string Role { get; private set; } = "staff";
    public string? Phone { get; private set; }
    public string Status { get; private set; } = "active";
    public string? CompanyId { get; private set; }
    public string? CompanyName { get; private set; }
    public string? PermissionsJson { get; private set; }
    public bool IsDemo { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private User() { }

    public User(
        string? id,
        string name,
        string email,
        string passwordHash,
        string? role = "staff",
        string? phone = null,
        string? status = "active",
        string? companyId = null,
        string? companyName = null,
        string? permissionsJson = null,
        bool isDemo = false)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"User id cannot exceed {IdMaxLength} characters.");
        Name = Guard.NotNullOrWhiteSpace(name, "User name", NameMaxLength);
        Email = Guard.NotNullOrWhiteSpace(email, "Email", EmailMaxLength).ToLowerInvariant();
        PasswordHash = passwordHash;
        Role = string.IsNullOrWhiteSpace(role) ? "staff" : role.Trim().ToLowerInvariant();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "active" : status.Trim().ToLowerInvariant();
        CompanyId = string.IsNullOrWhiteSpace(companyId) ? null : companyId.Trim();
        CompanyName = string.IsNullOrWhiteSpace(companyName) ? null : companyName.Trim();
        PermissionsJson = permissionsJson;
        IsDemo = isDemo;
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void UpdateProfile(string name, string? phone, string? role, string? companyId, string? companyName)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "User name", NameMaxLength);
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        if (!string.IsNullOrWhiteSpace(role)) Role = role.Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(companyId)) CompanyId = companyId.Trim();
        if (!string.IsNullOrWhiteSpace(companyName)) CompanyName = companyName.Trim();
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void SetPasswordHash(string passwordHash)
    {
        PasswordHash = passwordHash;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void SetRole(string role)
    {
        Role = Guard.NotNullOrWhiteSpace(role, "Role", RoleMaxLength).ToLowerInvariant();
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void SetStatus(string status)
    {
        Status = Guard.NotNullOrWhiteSpace(status, "Status", StatusMaxLength).ToLowerInvariant();
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void SetPermissions(string? json)
    {
        PermissionsJson = json;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

