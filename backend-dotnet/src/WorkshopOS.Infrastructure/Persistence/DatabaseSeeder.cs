using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WorkshopOS.Application.Common.Security;
using WorkshopOS.Domain.Companies;
using WorkshopOS.Domain.Manufacturers;
using WorkshopOS.Domain.Models;
using WorkshopOS.Domain.Packages;
using WorkshopOS.Domain.Suppliers;
using WorkshopOS.Domain.Users;

namespace WorkshopOS.Infrastructure.Persistence;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(ApplicationDbContext dbContext, IPasswordHasher passwordHasher, ILogger logger)
    {
        // 1. Companies & Users
        if (!await dbContext.Companies.AnyAsync())
        {
            var comp = new Company(
                id: "comp_1",
                name: "Apex Auto Care",
                workshopName: "Apex Auto Care & Diagnostics",
                email: "service@apexautocare.com",
                phone: "+1 555-019-2834",
                address: "1048 Industrial Parkway, Suite B",
                city: "Austin",
                country: "United States",
                status: "active",
                plan: "Pro",
                userCount: 4,
                maxUsers: 15,
                ownerName: "Alex Morgan",
                ownerEmail: "owner@workshopos.com",
                expiresAt: DateTime.UtcNow.AddYears(2),
                isDemo: true);

            await dbContext.Companies.AddAsync(comp);

            var owner = new User(
                id: "usr_owner_1",
                name: "Alex Morgan",
                email: "owner@workshopos.com",
                passwordHash: passwordHasher.Hash("password"),
                role: "owner",
                phone: "+1 555-019-2834",
                status: "active",
                companyId: "comp_1",
                companyName: "Apex Auto Care",
                isDemo: true);

            var admin = new User(
                id: "admin_super_1",
                name: "Super Admin",
                email: "admin@superadmin.com",
                passwordHash: passwordHasher.Hash("password"),
                role: "superadmin",
                status: "active",
                isDemo: true);

            var staff = new User(
                id: "usr_staff_2",
                name: "Sarah Jenkins",
                email: "sarah@workshopos.com",
                passwordHash: passwordHasher.Hash("password"),
                role: "admin",
                phone: "+1 555-019-2835",
                status: "active",
                companyId: "comp_1",
                companyName: "Apex Auto Care",
                isDemo: true);

            await dbContext.Users.AddRangeAsync(owner, admin, staff);
            await dbContext.SaveChangesAsync();
            logger.LogInformation("Seeded default company and users.");
        }

        // 2. Suppliers
        if (!await dbContext.Suppliers.AnyAsync())
        {
            var sup = new Supplier(
                id: "sup_1",
                name: "Apex Auto Parts Wholesale",
                company: "Apex Parts Co.",
                phone: "+1 555-019-9999",
                email: "orders@apexparts.com",
                address: "200 Supply Chain Way, Austin, TX",
                notes: "Primary OEM parts supplier",
                outstandingAmount: 0m,
                isDemo: true);

            await dbContext.Suppliers.AddAsync(sup);
            await dbContext.SaveChangesAsync();
        }

        // 3. Manufacturers & Models
        if (!await dbContext.Manufacturers.AnyAsync())
        {
            var toyota = new Manufacturer("mfg_toyota", "Toyota", "Japan");
            var honda = new Manufacturer("mfg_honda", "Honda", "Japan");
            var ford = new Manufacturer("mfg_ford", "Ford", "United States");
            var bmw = new Manufacturer("mfg_bmw", "BMW", "Germany");
            var mb = new Manufacturer("mfg_mb", "Mercedes-Benz", "Germany");

            await dbContext.Manufacturers.AddRangeAsync(toyota, honda, ford, bmw, mb);
            await dbContext.SaveChangesAsync();

            var models = new List<VehicleModel>
            {
                new("mod_corolla", toyota.Id, "Corolla", "Sedan"),
                new("mod_camry", toyota.Id, "Camry", "Sedan"),
                new("mod_rav4", toyota.Id, "RAV4", "SUV"),
                new("mod_civic", honda.Id, "Civic", "Sedan"),
                new("mod_accord", honda.Id, "Accord", "Sedan"),
                new("mod_crv", honda.Id, "CR-V", "SUV"),
                new("mod_f150", ford.Id, "F-150", "Truck"),
                new("mod_mustang", ford.Id, "Mustang", "Coupe"),
                new("mod_3series", bmw.Id, "3 Series", "Sedan"),
                new("mod_x5", bmw.Id, "X5", "SUV"),
                new("mod_cclass", mb.Id, "C-Class", "Sedan"),
                new("mod_glc", mb.Id, "GLC", "SUV")
            };

            await dbContext.VehicleModels.AddRangeAsync(models);
            await dbContext.SaveChangesAsync();
            logger.LogInformation("Seeded default vehicle manufacturers and models.");
        }

        // 4. Baseline Packages
        if (!await dbContext.Packages.AnyAsync())
        {
            var pkg1 = new Package("pkg_1", "Full Synthetic Oil & Filter Service", 120m, "Complete synthetic oil change with OEM filter and multi-point check.", null);
            var pkg2 = new Package("pkg_2", "Front Brake Pad & Rotor Replacement", 350m, "Premium ceramic brake pads and coated vented disc rotors replacement.", null);
            var pkg3 = new Package("pkg_3", "Air Conditioning Recharge & Sanitisation", 180m, "Complete AC evacuation, vacuum test, UV leak detection and refrigerant refill.", null);

            await dbContext.Packages.AddRangeAsync(pkg1, pkg2, pkg3);
            await dbContext.SaveChangesAsync();
        }
    }
}
