using System.Security.Cryptography;

namespace WorkshopOS.Domain.Common;

/// <summary>
/// Generates the opaque record ids used by the workshop-operations modules
/// (technicians, time tracking, packages, job cards, vehicle exits, products,
/// inventory, suppliers, purchases).
///
/// Those records have no human-meaningful key of their own — the numbers the
/// UI shows (REP-2026-005, PO-2026-0014, GP-2026-0090) are reference numbers
/// and live in their own unique columns — while the frontend has always keyed
/// them as <c>item_&lt;unix-ms&gt;_&lt;5 chars&gt;</c> and other records already
/// hold those values. Keeping the server on the same shape means existing
/// references (a work order's technician, a package's product line, a time
/// entry's job card) resolve without any translation layer.
/// </summary>
public static class RecordIds
{
    private const char AlphabetSeparator = '_';

    /// <summary>Creates a new id in the shape the frontend already uses.</summary>
    public static string New() =>
        $"item_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}{AlphabetSeparator}{Suffix()}";

    /// <summary>
    /// Normalises a caller-supplied id: blank gets a generated one, anything
    /// else is kept verbatim. This is what makes the legacy import lossless —
    /// <c>emp_1</c>, <c>prod_7</c> and <c>rep_3</c> stay exactly as the rest of
    /// the application already refers to them.
    /// </summary>
    public static string Normalize(string? candidate)
    {
        var trimmed = (candidate ?? string.Empty).Trim();
        return trimmed.Length == 0 ? New() : trimmed;
    }

    /// <summary>True when the id was supplied by a caller rather than generated here.</summary>
    public static bool IsForeignShaped(string id) =>
        id.Length > 0 && !id.StartsWith("item_", StringComparison.Ordinal);

    private const string Base36 = "0123456789abcdefghijklmnopqrstuvwxyz";

    private static string Suffix()
    {
        // Five base-36 characters, mirroring Math.random().toString(36).slice(2, 7).
        Span<byte> randomness = stackalloc byte[5];
        RandomNumberGenerator.Fill(randomness);

        var buffer = new char[randomness.Length];

        for (var i = 0; i < buffer.Length; i++)
        {
            buffer[i] = Base36[randomness[i] % Base36.Length];
        }

        return new string(buffer);
    }
}
