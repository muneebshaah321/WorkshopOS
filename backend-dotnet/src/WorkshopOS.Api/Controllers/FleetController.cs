using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Infrastructure.Persistence;

namespace WorkshopOS.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Produces("application/json")]
public sealed class FleetController : ControllerBase
{
    private readonly ApplicationDbContext _dbContext;
    private readonly IClientRepository _clientRepository;
    private readonly IUnitOfWork _unitOfWork;

    public FleetController(
        ApplicationDbContext dbContext,
        IClientRepository clientRepository,
        IUnitOfWork unitOfWork)
    {
        _dbContext = dbContext;
        _clientRepository = clientRepository;
        _unitOfWork = unitOfWork;
    }

    [HttpGet]
    [HttpGet("/api/fleets")]
    public async Task<IActionResult> GetFleet(
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        var clients = await _dbContext.Clients.Include(client => client.Vehicles).ToListAsync(cancellationToken);

        var allVehicles = clients.SelectMany(c => c.Vehicles.Select(v => new
        {
            _id = v.Id.ToString(),
            id = v.Id.ToString(),
            registrationNumber = v.RegistrationNumber ?? "",
            plate = v.RegistrationNumber ?? "",
            make = v.Make ?? "",
            manufacturer = v.Make ?? "",
            model = v.Model ?? "",
            year = v.Year ?? "",
            color = v.Color ?? "",
            vin = v.Vin ?? "",
            mileage = v.Mileage ?? "",
            transmission = v.Transmission ?? "Automatic",
            fuelType = v.FuelType ?? "Petrol",
            notes = v.Notes ?? "",
            clientId = c.Id.ToString(),
            client = c.Id.ToString(),
            clientName = c.Name,
            clientPhone = c.Phone
        })).ToList();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            allVehicles = allVehicles.Where(v =>
                v.registrationNumber.ToLowerInvariant().Contains(term) ||
                v.make.ToLowerInvariant().Contains(term) ||
                v.model.ToLowerInvariant().Contains(term) ||
                v.clientName.ToLowerInvariant().Contains(term) ||
                v.vin.ToLowerInvariant().Contains(term)).ToList();
        }

        var total = allVehicles.Count;
        var paged = allVehicles
            .Skip((Math.Max(1, page) - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        return Ok(new
        {
            fleet = paged,
            fleets = paged,
            vehicles = paged,
            items = paged,
            data = paged,
            total,
            pagination = new
            {
                page,
                pages = (int)Math.Ceiling(total / (double)pageSize),
                total,
                limit = pageSize
            }
        });
    }

    [HttpGet("{id}")]
    [HttpGet("/api/fleets/{id}")]
    public async Task<IActionResult> GetVehicle(string id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(id, out var vehicleId))
            return NotFound(new { message = "Vehicle not found" });

        var clients = await _dbContext.Clients.Include(client => client.Vehicles).ToListAsync(cancellationToken);
        foreach (var c in clients)
        {
            var v = c.Vehicles.FirstOrDefault(x => x.Id == vehicleId);
            if (v != null)
            {
                return Ok(new
                {
                    _id = v.Id.ToString(),
                    id = v.Id.ToString(),
                    registrationNumber = v.RegistrationNumber ?? "",
                    plate = v.RegistrationNumber ?? "",
                    make = v.Make ?? "",
                    manufacturer = v.Make ?? "",
                    model = v.Model ?? "",
                    year = v.Year ?? "",
                    color = v.Color ?? "",
                    vin = v.Vin ?? "",
                    mileage = v.Mileage ?? "",
                    transmission = v.Transmission ?? "Automatic",
                    fuelType = v.FuelType ?? "Petrol",
                    notes = v.Notes ?? "",
                    clientId = c.Id.ToString(),
                    client = c.Id.ToString(),
                    clientName = c.Name,
                    clientPhone = c.Phone
                });
            }
        }

        return NotFound(new { message = "Vehicle not found" });
    }

    public sealed record AddFleetVehicleRequest(
        string? ClientId,
        string? Client,
        string? RegistrationNumber,
        string? Plate,
        string? Make,
        string? Manufacturer,
        string? Model,
        string? Year,
        string? Color,
        string? Vin,
        string? Mileage,
        string? Transmission,
        string? FuelType,
        string? Notes);

    [HttpPost]
    [HttpPost("/api/fleets")]
    public async Task<IActionResult> CreateVehicle(
        [FromBody] AddFleetVehicleRequest request,
        CancellationToken cancellationToken)
    {
        var clientIdStr = request.ClientId ?? request.Client;
        if (!Guid.TryParse(clientIdStr, out var clientId))
            return BadRequest(new { message = "Valid clientId is required to add a vehicle." });

        var client = await _clientRepository.GetByIdAsync(clientId, cancellationToken);
        if (client == null)
            return NotFound(new { message = $"Client {clientId} not found." });

        var reg = request.RegistrationNumber ?? request.Plate ?? "";
        var make = request.Make ?? request.Manufacturer ?? "";
        var model = request.Model ?? "";

        var vehicle = client.AddVehicle(
            reg,
            make,
            model,
            request.Year,
            request.Color,
            request.Vin,
            request.Mileage,
            request.Transmission,
            request.FuelType,
            request.Notes);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new
        {
            _id = vehicle.Id.ToString(),
            id = vehicle.Id.ToString(),
            registrationNumber = vehicle.RegistrationNumber ?? "",
            plate = vehicle.RegistrationNumber ?? "",
            make = vehicle.Make ?? "",
            manufacturer = vehicle.Make ?? "",
            model = vehicle.Model ?? "",
            year = vehicle.Year ?? "",
            color = vehicle.Color ?? "",
            vin = vehicle.Vin ?? "",
            mileage = vehicle.Mileage ?? "",
            transmission = vehicle.Transmission ?? "Automatic",
            fuelType = vehicle.FuelType ?? "Petrol",
            notes = vehicle.Notes ?? "",
            clientId = client.Id.ToString(),
            client = client.Id.ToString(),
            clientName = client.Name,
            clientPhone = client.Phone
        });
    }

    [HttpDelete("{id}")]
    [HttpDelete("/api/fleets/{id}")]
    public async Task<IActionResult> DeleteVehicle(string id, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(id, out var vehicleId))
            return NotFound(new { message = "Vehicle not found" });

        var clients = await _dbContext.Clients.Include(client => client.Vehicles).ToListAsync(cancellationToken);
        foreach (var c in clients)
        {
            var v = c.Vehicles.FirstOrDefault(x => x.Id == vehicleId);
            if (v != null)
            {
                c.RemoveVehicle(vehicleId);
                await _unitOfWork.SaveChangesAsync(cancellationToken);
                return Ok(new { success = true, message = "Vehicle deleted." });
            }
        }

        return NotFound(new { message = "Vehicle not found" });
    }
}

