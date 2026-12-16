using WorkshopOS.Domain.Clients;

namespace WorkshopOS.Application.Common;

/// <summary>
/// Builds the vehicle display names the workshop modules snapshot alongside
/// their records, matching the frontend's own formatting.
/// </summary>
internal static class VehicleDisplay
{
    /// <summary>"REG (Make Model)" — appointments, estimates and work orders.</summary>
    public static string WithParentheses(Vehicle vehicle)
    {
        var detail = JoinMakeModel(vehicle);
        var plate = RegistrationNumber(vehicle);
        return detail.Length == 0 ? plate : $"{plate} ({detail})";
    }

    /// <summary>"REG — Make Model" — inspections.</summary>
    public static string WithDash(Vehicle vehicle)
    {
        var detail = JoinMakeModel(vehicle);
        var plate = RegistrationNumber(vehicle);
        return detail.Length == 0 ? plate : $"{plate} — {detail}";
    }

    private static string RegistrationNumber(Vehicle vehicle) =>
        string.IsNullOrWhiteSpace(vehicle.RegistrationNumber) ? "Vehicle" : vehicle.RegistrationNumber!;

    private static string JoinMakeModel(Vehicle vehicle)
    {
        var make = string.IsNullOrWhiteSpace(vehicle.Make) ? null : vehicle.Make!.Trim();
        var model = string.IsNullOrWhiteSpace(vehicle.Model) ? null : vehicle.Model!.Trim();

        return make is null && model is null
            ? string.Empty
            : string.Join(" ", new[] { make, model }.Where(part => part is not null));
    }
}
