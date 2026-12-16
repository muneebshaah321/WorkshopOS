namespace WorkshopOS.Domain.Common;

/// <summary>
/// Human-readable reference numbers (APT-…, INS-…, EST-…, WO-…, REP-…, INV-…,
/// PO-…, GP-…) shared by the repositories that stamp them. Numbering derives
/// from the highest existing suffix for the current year — never from the row
/// count — so deleting records can no longer produce duplicate references. The
/// unique index on the sequence column remains the concurrency backstop for
/// simultaneous creates.
/// </summary>
public static class SequenceNumbers
{
    /// <summary>Formats a reference such as "EST-2026-0048".</summary>
    public static string Format(string prefix, int value, int padding) =>
        $"{prefix}{value.ToString(new string('0', padding))}";

    /// <summary>
    /// Parses the numeric suffix following <paramref name="prefixLength"/>
    /// characters; returns null when the tail is not purely numeric.
    /// </summary>
    public static int? TryParseSuffix(string sequenceNumber, int prefixLength) =>
        sequenceNumber.Length > prefixLength
            && int.TryParse(sequenceNumber[prefixLength..], out var value)
            ? value
            : null;

    /// <summary>Builds the year prefix a module stamps on its references ("REP-2026-").</summary>
    public static string YearPrefix(string moduleCode) => $"{moduleCode}-{DateTime.UtcNow.Year}-";

    /// <summary>
    /// Next reference in the series, taken from the highest suffix already
    /// present for the year and falling back to <paramref name="seed"/> when
    /// the table holds none. <paramref name="prefix"/> must include the trailing
    /// dash produced by <see cref="YearPrefix"/>.
    /// </summary>
    public static string Next(IEnumerable<string> existingReferences, string prefix, int seed, int padding)
    {
        var highest = existingReferences
            .Select(reference => TryParseSuffix(reference, prefix.Length) ?? 0)
            .DefaultIfEmpty(seed)
            .Max();

        return Format(prefix, highest + 1, padding);
    }
}

/// <summary>
/// Starting suffixes for empty tables, chosen so a fresh install keeps the
/// legacy UI's numbering style (EST-yyyy-0043, WO-yyyy-101, PO-yyyy-0014,
/// GP-yyyy-0090).
/// </summary>
public static class SequenceSeed
{
    public const int Appointment = 0;
    public const int Inspection = 0;
    public const int Estimate = 42;
    public const int WorkOrder = 100;
    public const int JobCard = 0;
    public const int Invoice = 0;
    public const int PurchaseOrder = 13;
    public const int GatePass = 89;
}
