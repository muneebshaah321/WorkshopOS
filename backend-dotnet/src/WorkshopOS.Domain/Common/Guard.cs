namespace WorkshopOS.Domain.Common;

/// <summary>
/// Guard clauses shared by every aggregate. Violations throw
/// <see cref="DomainException"/>, which the API's error middleware reports as
/// HTTP 422 with the message shown to the user.
/// </summary>
public static class Guard
{
    public static string NotNullOrWhiteSpace(string? value, string fieldName, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new DomainException($"{fieldName} is required.");
        }

        var normalised = value.Trim();

        if (normalised.Length > maxLength)
        {
            throw new DomainException($"{fieldName} cannot exceed {maxLength} characters.");
        }

        return normalised;
    }

    /// <summary>Trims an optional value; empty becomes null, over-length throws.</summary>
    public static string? Optional(string? value, int maxLength)
    {
        var normalised = (value ?? string.Empty).Trim();

        if (normalised.Length == 0)
        {
            return null;
        }

        if (normalised.Length > maxLength)
        {
            throw new DomainException($"Value cannot exceed {maxLength} characters.");
        }

        return normalised;
    }

    /// <summary>Rejects values outside an inclusive range (quantities, rates, percentages).</summary>
    public static decimal InRange(decimal value, decimal minimum, decimal maximum, string fieldName)
    {
        if (value < minimum || value > maximum)
        {
            throw new DomainException($"{fieldName} must be between {minimum} and {maximum}.");
        }

        return value;
    }

    public static int InRange(int value, int minimum, int maximum, string fieldName)
    {
        if (value < minimum || value > maximum)
        {
            throw new DomainException($"{fieldName} must be between {minimum} and {maximum}.");
        }

        return value;
    }

    public static decimal NonNegative(decimal value, string fieldName)
    {
        if (value < 0m)
        {
            throw new DomainException($"{fieldName} cannot be negative.");
        }

        return value;
    }

    public static int NonNegative(int value, string fieldName)
    {
        if (value < 0)
        {
            throw new DomainException($"{fieldName} cannot be negative.");
        }

        return value;
    }

    public static decimal Positive(decimal value, string fieldName)
    {
        if (value <= 0m)
        {
            throw new DomainException($"{fieldName} must be greater than zero.");
        }

        return value;
    }

    /// <summary>Domain rule assertion used for state transitions and cross-value checks.</summary>
    public static void AggregateShouldSatisfy(bool condition, string message)
    {
        if (!condition)
        {
            throw new DomainException(message);
        }
    }

    /// <summary>Rejects a null reference to another aggregate (FK guards).</summary>
    public static T NotNull<T>(T? value, string fieldName) where T : class
    {
        if (value is null)
        {
            throw new DomainException($"{fieldName} is required.");
        }

        return value;
    }
}
