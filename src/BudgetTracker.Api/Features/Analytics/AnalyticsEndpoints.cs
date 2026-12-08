using System.Security.Claims;
using BudgetTracker.Api.Auth;
using BudgetTracker.Api.Features.Analytics.Insights;
using BudgetTracker.Api.Features.Transactions;

namespace BudgetTracker.Api.Features.Analytics;

public static class AnalyticsEndpoints
{
    public static IEndpointRouteBuilder MapAnalyticsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapInsightsEndpoints();
        endpoints.MapGet("/analytics/overview", async (
            [AsParameters] TransactionFilter filter, SpendingAnalytics analytics,
            ClaimsPrincipal principal, CancellationToken cancellationToken) =>
        {
            if (!filter.IsValid())
                return Results.BadRequest(TransactionFilters.InvalidPeriod);

            var userId = principal.GetUserId();
            var scope = await analytics.ResolveScopeAsync(userId, filter, cancellationToken);
            return Results.Ok(await analytics.GetOverviewAsync(userId, scope, cancellationToken));
        }).RequireAuthorization().WithName("GetSpendingOverview");

        endpoints.MapGet("/analytics/category", async (
            [AsParameters] TransactionFilter filter, string? category, SpendingAnalytics analytics,
            ClaimsPrincipal principal, CancellationToken cancellationToken) =>
        {
            if (!filter.IsValid())
                return Results.BadRequest(TransactionFilters.InvalidPeriod);

            var userId = principal.GetUserId();
            var scope = await analytics.ResolveScopeAsync(userId, filter, cancellationToken);
            var details = await analytics.GetDetailsAsync(userId, scope, category, merchant: null, cancellationToken);
            return Results.Ok(details);
        }).RequireAuthorization().WithName("GetSpendingCategory");
        return endpoints;
    }
}
