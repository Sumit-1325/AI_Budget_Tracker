using System.Security.Claims;
using BudgetTracker.Api.Auth;
using BudgetTracker.Api.Features.Analytics.Insights;

namespace BudgetTracker.Api.Features.Analytics;

public static class AnalyticsEndpoints
{
    public static IEndpointRouteBuilder MapAnalyticsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapInsightsEndpoints();
        endpoints.MapGet("/analytics/overview", async (
            DateOnly? from, DateOnly? to, string? account, SpendingAnalytics analytics,
            ClaimsPrincipal principal, CancellationToken cancellationToken) =>
        {
            if (!SpendingScope.IsValid(from, to))
                return Results.BadRequest("Select a valid date range of up to 366 days.");

            var userId = principal.GetUserId();
            var scope = await analytics.ResolveScopeAsync(userId, from, to, account, cancellationToken);
            var overview = await analytics.GetOverviewAsync(userId, scope, cancellationToken);
            return Results.Ok(overview);
        }).RequireAuthorization().WithName("GetSpendingOverview");

        endpoints.MapGet("/analytics/category", async (
            DateOnly from, DateOnly to, string? account, string? category, SpendingAnalytics analytics,
            ClaimsPrincipal principal, CancellationToken cancellationToken) =>
        {
            if (!SpendingScope.IsValid(from, to))
                return Results.BadRequest("Select a valid date range of up to 366 days.");

            var scope = new SpendingScope(from, to, account);
            var details = await analytics.GetDetailsAsync(principal.GetUserId(), scope, category,
                merchant: null, cancellationToken);
            return Results.Ok(details);
        }).RequireAuthorization().WithName("GetSpendingCategory");
        return endpoints;
    }
}
