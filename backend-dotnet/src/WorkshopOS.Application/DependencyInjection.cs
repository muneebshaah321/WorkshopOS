using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using WorkshopOS.Application.Common.Behaviors;
using WorkshopOS.Application.Inspections.Workflow;
using WorkshopOS.Application.Inventory.Workflow;

namespace WorkshopOS.Application;

/// <summary>
/// Registers the Application layer's services: MediatR (with all command /
/// query handlers from this assembly), the validation pipeline behavior,
/// every FluentValidation validator and the application services.
/// </summary>
public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        var assembly = typeof(DependencyInjection).Assembly;

        services.AddMediatR(configuration =>
        {
            configuration.RegisterServicesFromAssembly(assembly);
            configuration.AddOpenBehavior(typeof(ValidationBehavior<,>));
        });

        services.AddValidatorsFromAssembly(assembly, includeInternalTypes: true);

        services.AddScoped<IInspectionWorkPackageService, InspectionWorkPackageService>();
        services.AddScoped<IStockLedger, StockLedger>();

        return services;
    }
}
