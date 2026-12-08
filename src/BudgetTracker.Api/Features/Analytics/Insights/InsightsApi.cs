using System.Security.Claims;
using BudgetTracker.Api.Auth;
using BudgetTracker.Api.Features.Transactions;

namespace BudgetTracker.Api.Features.Analytics.Insights;

public static class InsightsApi
{
    public static IEndpointRouteBuilder MapInsightsEndpoints(this IEndpointRouteBuilder routes)
    {
        routes.MapGet("/insights", async (
            [AsParameters] TransactionFilter filter, SpendingAnalytics analytics,
            IInsightsService insightsService, ClaimsPrincipal principal, CancellationToken cancellationToken) =>
        {
            if (!filter.IsValid())
                return Results.BadRequest(TransactionFilters.InvalidPeriod);

            var userId = principal.GetUserId();
            var scope = await analytics.ResolveScopeAsync(userId, filter, cancellationToken);
            return Results.Ok(await insightsService.GenerateInsightsAsync(userId, scope, cancellationToken));
        }).RequireAuthorization().WithName("GetInsights");
        return routes;
    }
}
