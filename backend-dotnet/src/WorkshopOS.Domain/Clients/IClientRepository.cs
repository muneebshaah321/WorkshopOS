using WorkshopOS.Domain.Common;

namespace WorkshopOS.Domain.Clients;

/// <summary>
/// Repository contract for the Client aggregate. Implemented in the
/// Infrastructure layer; consumed by the Application layer's use cases.
/// </summary>
public interface IClientRepository
{
    /// <summary>Loads a client aggregate (including its vehicles) by id.</summary>
    Task<Client?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Finds a client by its (normalised) e-mail address.</summary>
    Task<Client?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>
    /// Checks whether a client with the given e-mail already exists. Pass
    /// <paramref name="excludeClientId"/> when checking during an update.
    /// Empty or whitespace e-mails never exist (e-mail is optional).
    /// </summary>
    Task<bool> EmailExistsAsync(string email, Guid? excludeClientId = null, CancellationToken cancellationToken = default);

    /// <summary>
    /// Checks whether any vehicle (across all clients) already uses the given
    /// VIN. Pass <paramref name="excludeVehicleId"/> when checking during an update.
    /// Empty or whitespace VINs never exist (VIN is optional).
    /// </summary>
    Task<bool> VinExistsAsync(string vin, Guid? excludeVehicleId = null, CancellationToken cancellationToken = default);

    /// <summary>
    /// VIN uniqueness check with a whole exclusion set — used when a
    /// submission replaces a client's entire vehicle collection, so VINs
    /// being re-assigned between that client's own vehicles do not count as
    /// conflicts (they are all rewritten in the same transaction).
    /// </summary>
    Task<bool> VinExistsAsync(string vin, IReadOnlyCollection<Guid> excludeVehicleIds, CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns one page of clients, optionally filtered by free-text search
    /// across the client's name, e-mail, phone, city and the registration
    /// numbers, makes and models of its vehicles, ordered by name.
    /// </summary>
    /// <returns>The page of clients plus the total count after filtering.</returns>
    Task<(IReadOnlyList<Client> Items, int TotalCount)> GetPagedAsync(
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    /// <summary>Appends a new client to the repository.</summary>
    Task AddAsync(Client client, CancellationToken cancellationToken = default);

    /// <summary>Removes a client (and, via cascade, its vehicles).</summary>
    void Remove(Client client);
}

/// <summary>
/// Unit of work abstraction: use cases persist all aggregate changes with a
/// single transactional save.
/// </summary>
public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
