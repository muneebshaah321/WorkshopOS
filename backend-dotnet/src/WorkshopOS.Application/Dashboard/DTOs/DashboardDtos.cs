using WorkshopOS.Application.Companies.DTOs;

namespace WorkshopOS.Application.Dashboard.DTOs;

public sealed record DashboardStatsNumbersDto(
    int TotalClients,
    int TotalFleet,
    int TotalVehicles,
    int TotalProducts,
    int TotalRepairs,
    int TotalCompanies,
    int TotalUsers,
    int ActiveSubscriptions,
    int TrialCompanies,
    int ExpiredSubscriptions,
    decimal MonthlyRevenue);

public sealed record DashboardCountsDto(
    int Clients,
    int Fleet,
    int Models,
    int Manufacturers,
    int Products,
    int Repairing);

public sealed record RecentSubscriptionDto(
    string _id,
    string CompanyName,
    string Plan,
    decimal Amount,
    string Date,
    string Status);

public sealed record GrowthPointDto(
    string Month,
    int Companies,
    decimal Revenue);

public sealed record DashboardStatsDto(
    DashboardStatsNumbersDto Stats,
    DashboardCountsDto Counts,
    IReadOnlyList<CompanyDto> RecentCompanies,
    IReadOnlyList<RecentSubscriptionDto> RecentSubscriptions,
    IReadOnlyList<GrowthPointDto> Growth);

