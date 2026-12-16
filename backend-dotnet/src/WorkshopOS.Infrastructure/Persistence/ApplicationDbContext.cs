using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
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

namespace WorkshopOS.Infrastructure.Persistence;

/// <summary>
/// EF Core database context for WorkshopOS. Also implements
/// <see cref="IUnitOfWork"/> so use cases can persist changes without
/// depending on EF Core directly.
/// </summary>
public class ApplicationDbContext : DbContext, IUnitOfWork
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
    {
    }

    public DbSet<Client> Clients => Set<Client>();

    public DbSet<Vehicle> Vehicles => Set<Vehicle>();

    public DbSet<Appointment> Appointments => Set<Appointment>();

    public DbSet<Inspection> Inspections => Set<Inspection>();

    public DbSet<Estimate> Estimates => Set<Estimate>();

    public DbSet<WorkOrder> WorkOrders => Set<WorkOrder>();

    public DbSet<Technician> Technicians => Set<Technician>();

    public DbSet<TimeEntry> TimeEntries => Set<TimeEntry>();

    public DbSet<ClockSession> ClockSessions => Set<ClockSession>();

    public DbSet<Product> Products => Set<Product>();

    public DbSet<InventoryMovement> InventoryMovements => Set<InventoryMovement>();

    public DbSet<StockReservation> StockReservations => Set<StockReservation>();

    public DbSet<Manufacturer> Manufacturers => Set<Manufacturer>();

    public DbSet<VehicleModel> VehicleModels => Set<VehicleModel>();

    public DbSet<Package> Packages => Set<Package>();

    public DbSet<Domain.Repairing.Repairing> Repairing => Set<Domain.Repairing.Repairing>();

    public DbSet<Supplier> Suppliers => Set<Supplier>();

    public DbSet<PurchaseOrder> PurchaseOrders => Set<PurchaseOrder>();

    public DbSet<ServiceReminder> ServiceReminders => Set<ServiceReminder>();

    public DbSet<VehicleExit> VehicleExits => Set<VehicleExit>();

    public DbSet<User> Users => Set<User>();

    public DbSet<Company> Companies => Set<Company>();

    public DbSet<ActivityLog> ActivityLogs => Set<ActivityLog>();

    public DbSet<EmailOtp> EmailOtps => Set<EmailOtp>();

    /// <summary>
    /// <see cref="DateOnly"/> maps to a native MySQL <c>date</c> column, but
    /// the opt-in SQLite provider used for local verification has no date
    /// type, so the same properties fall back to a text column there.
    /// </summary>
    private static readonly ValueConverter<DateOnly, string> DateOnlyToString = new(
        date => date.ToString("yyyy-MM-dd"),
        text => DateOnly.Parse(text));

    private static readonly ValueConverter<DateOnly?, string?> NullableDateOnlyToString = new(
        date => date.HasValue ? date.Value.ToString("yyyy-MM-dd") : null,
        text => string.IsNullOrEmpty(text) ? null : DateOnly.Parse(text));

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);

        // Child rows of the Estimate / WorkOrder / Inspection aggregates are
        // persisted as JSON columns through private "Persisted*" seams, not as
        // relational entities. Ignoring them stops EF from discovering them
        // through the aggregate navigation properties and demanding keys.
        modelBuilder.Ignore<EstimateLine>();
        modelBuilder.Ignore<WorkOrderItem>();
        modelBuilder.Ignore<InspectionChecklistItem>();
        modelBuilder.Ignore<ProductComponent>();
        modelBuilder.Ignore<RepairEstimateItem>();
        modelBuilder.Ignore<JobCardDetails>();
        modelBuilder.Ignore<RepairInvoiceDetails>();
        modelBuilder.Ignore<PaymentEntry>();
        modelBuilder.Ignore<PurchaseOrderLine>();

        if (!Database.IsMySql())
        {
            foreach (var entityType in modelBuilder.Model.GetEntityTypes())
            {
                foreach (var property in entityType.GetProperties())
                {
                    if (property.ClrType == typeof(DateOnly))
                    {
                        property.SetValueConverter(DateOnlyToString);
                    }
                    else if (property.ClrType == typeof(DateOnly?))
                    {
                        property.SetValueConverter(NullableDateOnlyToString);
                    }
                }
            }
        }
    }
}
