namespace WorkshopOS.Api.Contracts;

/// <summary>
/// Request body for POST /api/employees. <c>Id</c> is optional: the import
/// sends the legacy key ("emp_3") so history keeps its identity, while the
/// add form leaves it empty and the server mints one.
/// </summary>
public sealed record CreateTechnicianRequest(
    string? Id,
    string Name,
    string? Email,
    string Phone,
    string? Designation,
    string? Speciality,
    bool? IsHourlyPaid,
    decimal HourlyRate,
    string? Status,
    DateOnly? JoinedDate);

/// <summary>Request body for PUT /api/employees/{id} (profile save; status is separate).</summary>
public sealed record UpdateTechnicianRequest(
    string Name,
    string? Email,
    string Phone,
    string? Designation,
    string? Speciality,
    bool? IsHourlyPaid,
    decimal HourlyRate,
    DateOnly? JoinedDate);

/// <summary>Request body for PATCH /api/employees/{id}/status (activate / retire).</summary>
public sealed record ChangeTechnicianStatusRequest(string Status);
