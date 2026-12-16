using Microsoft.EntityFrameworkCore;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Clients.ValueObjects;
using WorkshopOS.Domain.Common;

namespace WorkshopOS.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF Core implementation of the Client aggregate repository.
/// </summary>
internal sealed class ClientRepository : IClientRepository
{
    private readonly ApplicationDbContext _context;

    public ClientRepository(ApplicationDbContext context)
    {
        _context = context;
    }

    public Task<Client?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        _context.Clients
            .Include(client => client.Vehicles)
            .FirstOrDefaultAsync(client => client.Id == id, cancellationToken);

    public Task<Client?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return Task.FromResult<Client?>(null);
        }

        // Normalise before the query — see the note on EmailExistsAsync.
        var candidate = EmailAddress.Create(email);

        return _context.Clients
            .Include(client => client.Vehicles)
            .FirstOrDefaultAsync(client => client.Email == candidate, cancellationToken);
    }

    public Task<bool> EmailExistsAsync(
        string email,
        Guid? excludeClientId = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return Task.FromResult(false);
        }

        // Validate/normalise BEFORE building the query: calling Create inside
        // the expression would throw during EF's parameter evaluation, and EF
        // would wrap the DomainException in an InvalidOperationException.
        var candidate = EmailAddress.Create(email);

        return _context.Clients.AnyAsync(
            client => client.Email == candidate
                      && (excludeClientId == null || client.Id != excludeClientId.Value),
            cancellationToken);
    }

    public Task<bool> VinExistsAsync(
        string vin,
        Guid? excludeVehicleId = null,
        CancellationToken cancellationToken = default) =>
        string.IsNullOrWhiteSpace(vin)
            ? Task.FromResult(false)
            : _context.Vehicles.AnyAsync(
                vehicle => vehicle.Vin == vin.Trim().ToUpperInvariant()
                           && (excludeVehicleId == null || vehicle.Id != excludeVehicleId.Value),
                cancellationToken);

    public Task<bool> VinExistsAsync(
        string vin,
        IReadOnlyCollection<Guid> excludeVehicleIds,
        CancellationToken cancellationToken = default) =>
        string.IsNullOrWhiteSpace(vin)
            ? Task.FromResult(false)
            : _context.Vehicles.AnyAsync(
                vehicle => vehicle.Vin == vin.Trim().ToUpperInvariant()
                           && !excludeVehicleIds.Contains(vehicle.Id),
                cancellationToken);

    public async Task<(IReadOnlyList<Client> Items, int TotalCount)> GetPagedAsync(
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Clients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            // The cast to the provider type lets EF apply the EmailAddress
            // value conversion, so LIKE can run over the mapped column.
            query = query.Where(client =>
                EF.Functions.Like(client.Name, pattern) ||
                EF.Functions.Like(client.Phone, pattern) ||
                EF.Functions.Like(client.City, pattern) ||
                EF.Functions.Like((string)(object)client.Email!, pattern) ||
                client.Vehicles.Any(vehicle =>
                    EF.Functions.Like(vehicle.RegistrationNumber, pattern) ||
                    EF.Functions.Like(vehicle.Make, pattern) ||
                    EF.Functions.Like(vehicle.Model, pattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderBy(client => client.Name)
            .ThenBy(client => client.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Include(client => client.Vehicles)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public async Task AddAsync(Client client, CancellationToken cancellationToken = default) =>
        await _context.Clients.AddAsync(client, cancellationToken);

    public void Remove(Client client) => _context.Clients.Remove(client);
}
