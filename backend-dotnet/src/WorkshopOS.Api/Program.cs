using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using WorkshopOS.Api.Middleware;
using WorkshopOS.Api.Security;
using WorkshopOS.Application;
using WorkshopOS.Infrastructure;
using WorkshopOS.Infrastructure.Security;
using WorkshopOS.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

// A production deployment must not run with the development signing key.
if (!builder.Environment.IsDevelopment())
{
    var jwtKey = builder.Configuration["Jwt:Key"];
    if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey == JwtTokenGenerator.DevelopmentFallbackKey || jwtKey.Length < 32)
    {
        throw new InvalidOperationException(
            "Jwt:Key must be set (>= 32 characters) outside Development, e.g. environment variable Jwt__Key.");
    }
}

// Layers
builder.Services.AddApplication();                                  // MediatR + CQRS handlers + FluentValidation
builder.Services.AddInfrastructure(builder.Configuration);          // EF Core (MySQL) + repositories

// API surface
builder.Services.AddControllers().AddJsonOptions(options =>
{
    // Accept/emit enums as strings: "Individual", "Corporate", ...
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new()
    {
        Title = "WorkshopOS — Client Info API",
        Version = "v1",
        Description = "Client Info module: clients and the vehicles registered to them (Clean Architecture + CQRS).",
    });
});

// Allow the Vite dev server (localhost/127.0.0.1, any port) to call the API.
const string CorsPolicy = "WorkshopOSLocalDev";
builder.Services.AddCors(options => options.AddPolicy(CorsPolicy, policy => policy
    .SetIsOriginAllowed(origin =>
        origin.StartsWith("http://localhost", StringComparison.OrdinalIgnoreCase) ||
        origin.StartsWith("http://127.0.0.1", StringComparison.OrdinalIgnoreCase))
    .AllowAnyHeader()
    .AllowAnyMethod()));

// Brute-force protection for sign-in, sign-up and one-time-code endpoints
// (per client IP; tune with RateLimiting:AuthPermitPerMinute).
var authPermitPerMinute = builder.Configuration.GetValue<int?>("RateLimiting:AuthPermitPerMinute") ?? 20;
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = authPermitPerMinute,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
        }));
});

var app = builder.Build();

// Translate domain/application exceptions into RFC 7807 problem responses.
app.UseMiddleware<ErrorHandlingMiddleware>();
app.UseCors(CorsPolicy);
app.UseRateLimiter();
app.UseMiddleware<JwtAuthenticationMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "WorkshopOS — Complete API v1"));
}

await using (var scope = app.Services.CreateAsyncScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    if (app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
    {
        await dbContext.Database.MigrateAsync();
        app.Logger.LogInformation("Database migrations applied on start-up.");
    }

    var passwordHasher = scope.ServiceProvider.GetRequiredService<WorkshopOS.Application.Common.Security.IPasswordHasher>();
    await DatabaseSeeder.SeedAsync(dbContext, passwordHasher, app.Logger);
}

app.MapControllers();

app.Logger.LogInformation("WorkshopOS Client Info API starting (environment: {Environment})…", app.Environment.EnvironmentName);
app.Run();

/// <summary>Exposed for integration testing (WebApplicationFactory).</summary>
public partial class Program
{
}
