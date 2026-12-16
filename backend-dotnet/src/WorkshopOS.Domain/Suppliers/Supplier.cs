using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Suppliers;

public class Supplier : StringKeyedEntity, IAggregateRoot
{
    public const int IdMaxLength = 64;
    public const int NameMaxLength = 150;
    public const int CompanyMaxLength = 150;
    public const int PhoneMaxLength = 40;
    public const int EmailMaxLength = 150;
    public const int AddressMaxLength = 300;
    public const int NotesMaxLength = 500;

    public string Name { get; private set; } = default!;
    public string? Company { get; private set; }
    public string? Phone { get; private set; }
    public string? Email { get; private set; }
    public string? Address { get; private set; }
    public string? Notes { get; private set; }
    public decimal OutstandingAmount { get; private set; }
    public bool IsDemo { get; private set; }

    public DateTime CreatedAtUtc { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private Supplier() { }

    public Supplier(
        string? id,
        string name,
        string? company,
        string? phone,
        string? email,
        string? address,
        string? notes,
        decimal outstandingAmount = 0,
        bool isDemo = false)
    {
        Id = RecordIds.Normalize(id);
        Guard.AggregateShouldSatisfy(Id.Length <= IdMaxLength, $"Supplier id cannot exceed {IdMaxLength} characters.");
        Name = Guard.NotNullOrWhiteSpace(name, "Supplier name", NameMaxLength);
        Company = string.IsNullOrWhiteSpace(company) ? null : company.Trim();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        OutstandingAmount = Math.Max(0, outstandingAmount);
        IsDemo = isDemo;
        CreatedAtUtc = DateTime.UtcNow;
    }

    public void Update(
        string name,
        string? company,
        string? phone,
        string? email,
        string? address,
        string? notes,
        decimal outstandingAmount,
        bool isDemo)
    {
        Name = Guard.NotNullOrWhiteSpace(name, "Supplier name", NameMaxLength);
        Company = string.IsNullOrWhiteSpace(company) ? null : company.Trim();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        OutstandingAmount = Math.Max(0, outstandingAmount);
        IsDemo = isDemo;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

