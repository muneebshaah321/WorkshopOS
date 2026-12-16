using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Users;

public class EmailOtp : StringKeyedEntity, IAggregateRoot
{
    public const int EmailMaxLength = 150;
    public const int CodeMaxLength = 20;
    public const int PurposeMaxLength = 50;

    public string Email { get; private set; } = default!;
    public string Code { get; private set; } = default!;
    public string Purpose { get; private set; } = "signup";
    public DateTime ExpiresAtUtc { get; private set; }
    public bool IsUsed { get; private set; }
    public DateTime CreatedAtUtc { get; private set; }

    private EmailOtp() { }

    public EmailOtp(string? id, string email, string code, string purpose, TimeSpan validDuration)
    {
        Id = RecordIds.Normalize(id);
        Email = Guard.NotNullOrWhiteSpace(email, "Email", EmailMaxLength).ToLowerInvariant();
        Code = Guard.NotNullOrWhiteSpace(code, "Code", CodeMaxLength);
        Purpose = Guard.NotNullOrWhiteSpace(purpose, "Purpose", PurposeMaxLength).ToLowerInvariant();
        CreatedAtUtc = DateTime.UtcNow;
        ExpiresAtUtc = CreatedAtUtc.Add(validDuration);
        IsUsed = false;
    }

    public bool IsValid(string code)
    {
        return !IsUsed && DateTime.UtcNow <= ExpiresAtUtc && string.Equals(Code, code.Trim(), StringComparison.OrdinalIgnoreCase);
    }

    public void MarkUsed()
    {
        IsUsed = true;
    }
}

