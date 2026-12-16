using System.Text.RegularExpressions;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Clients.ValueObjects;

/// <summary>
/// Value object representing a client e-mail address. Guarantees a valid,
/// normalised (lower-case) address — an EmailAddress instance can never hold
/// an invalid value.
/// </summary>
public sealed partial class EmailAddress : ValueObject
{
    private const int MaxLength = 254;

    [GeneratedRegex(
        "^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+@[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)+$",
        RegexOptions.CultureInvariant | RegexOptions.ExplicitCapture)]
    private static partial Regex EmailRegex();

    public string Value { get; }

    private EmailAddress(string value)
    {
        Value = value;
    }

    /// <summary>Creates a validated, normalised e-mail address.</summary>
    /// <exception cref="DomainException">Thrown when the value is not a valid e-mail address.</exception>
    public static EmailAddress Create(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new DomainException("Email address is required.");
        }

        var normalised = value.Trim().ToLowerInvariant();

        if (normalised.Length > MaxLength)
        {
            throw new DomainException($"Email address cannot exceed {MaxLength} characters.");
        }

        if (!EmailRegex().IsMatch(normalised))
        {
            throw new DomainException("Email address is not valid.");
        }

        return new EmailAddress(normalised);
    }

    /// <summary>
    /// Creates a validated address, or null when nothing was entered. Used by
    /// the modules where an e-mail is optional (technicians, suppliers).
    /// </summary>
    /// <exception cref="DomainException">Thrown when a value is present but not a valid address.</exception>
    public static EmailAddress? CreateOptional(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        return Create(value);
    }

    /// <summary>Persistence-only rehydration of an already-validated value.</summary>
    internal static EmailAddress FromPersistence(string value) => new(value);

    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    public override string ToString() => Value;
}
