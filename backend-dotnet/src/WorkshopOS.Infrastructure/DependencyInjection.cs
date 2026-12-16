using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using WorkshopOS.Application.Common.Security;
using WorkshopOS.Domain.ActivityLogs;
using WorkshopOS.Domain.Appointments;
using WorkshopOS.Domain.Clients;
using WorkshopOS.Domain.Common;
using WorkshopOS.Domain.Companies;
using WorkshopOS.Domain.Estimates;
using WorkshopOS.Domain.Inspections;
using WorkshopOS.Domain.Inventory;
using WorkshopOS.Domain.Manufacturers;
using WorkshopOS.Domain.Models;
using WorkshopOS.Domain.Packages;
using WorkshopOS.Domain.Products;
using WorkshopOS.Domain.Purchases;
using WorkshopOS.Domain.Reminders;
using WorkshopOS.Domain.Repairing;
using WorkshopOS.Domain.Suppliers;
using WorkshopOS.Domain.Technicians;
using WorkshopOS.Domain.TimeTracking;
using WorkshopOS.Domain.Users;
using WorkshopOS.Domain.VehicleExits;
using WorkshopOS.Domain.WorkOrders;
using WorkshopOS.Infrastructure.Persistence;
using WorkshopOS.Infrastructure.Persistence.Repositories;
using WorkshopOS.Infrastructure.Security;

namespace WorkshopOS.Infrastructure;

/// <summary>
/// Registers the Infrastructure layer: the DbContext (MySQL via Pomelo by
/// default, with an opt-in SQLite provider for local verification without a
/// MySQL server) and the aggregate repositories.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Default")
            ?? throw new InvalidOperationException(
                "Connection string \"Default\" is not configured (check appsettings.json).");

        var provider = configuration["Database:Provider"] ?? "MySql";
        var migrationsAssembly = typeof(DependencyInjection).Assembly.FullName;

        services.AddDbContext<ApplicationDbContext>(options =>
        {
            if (provider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
            {
                options.UseSqlite(connectionString, sqlite => sqlite.MigrationsAssembly(migrationsAssembly));
            }
            else
            {
                // Pin the server version so neither design-time migrations
                // nor application start-up require a live connection to
                // determine the server capabilities.
                var serverVersion = new MySqlServerVersion(new Version(8, 0, 40));
                options.UseMySql(connectionString, serverVersion, mySql =>
                {
                    mySql.MigrationsAssembly(migrationsAssembly);

                    // A workshop restarts its database more often than its
                    // API; retrying short outages beats failing the first
                    // request after every boot.
                    mySql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(8), errorNumbersToAdd: null);
                });
            }
        });

        services.AddScoped<IClientRepository, ClientRepository>();
        services.AddScoped<IAppointmentRepository, AppointmentRepository>();
        services.AddScoped<IInspectionRepository, InspectionRepository>();
        services.AddScoped<IEstimateRepository, EstimateRepository>();
        services.AddScoped<IWorkOrderRepository, WorkOrderRepository>();
        services.AddScoped<ITechnicianRepository, TechnicianRepository>();
        services.AddScoped<ITimeEntryRepository, TimeEntryRepository>();
        services.AddScoped<IClockSessionRepository, ClockSessionRepository>();
        services.AddScoped<IProductRepository, ProductRepository>();
        services.AddScoped<IInventoryMovementRepository, InventoryMovementRepository>();
        services.AddScoped<IStockReservationRepository, StockReservationRepository>();
        services.AddScoped<IManufacturerRepository, ManufacturerRepository>();
        services.AddScoped<IVehicleModelRepository, VehicleModelRepository>();
        services.AddScoped<IPackageRepository, PackageRepository>();
        services.AddScoped<IRepairingRepository, RepairingRepository>();
        services.AddScoped<ISupplierRepository, SupplierRepository>();
        services.AddScoped<IPurchaseOrderRepository, PurchaseOrderRepository>();
        services.AddScoped<IServiceReminderRepository, ServiceReminderRepository>();
        services.AddScoped<IVehicleExitRepository, VehicleExitRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<ICompanyRepository, CompanyRepository>();
        services.AddScoped<IActivityLogRepository, ActivityLogRepository>();
        services.AddScoped<IEmailOtpRepository, EmailOtpRepository>();
        services.AddSingleton<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddSingleton<IVerificationTokenService, VerificationTokenService>();
        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<ApplicationDbContext>());

        return services;
    }
}
