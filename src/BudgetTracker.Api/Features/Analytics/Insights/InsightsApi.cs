using System.Security.Claims;
using BudgetTracker.Api.Auth;

namespace BudgetTracker.Api.Features.Analytics.Insights;

public static class InsightsApi
{
    public static IEndpointRouteBuilder MapInsightsEndpoints(this IEndpointRouteBuilder routes)
    {
        routes.MapGet("/insights", async (
            DateOnly? from, DateOnly? to, string? account, SpendingAnalytics analytics,
            IInsightsService insightsService, ClaimsPrincipal principal, CancellationToken cancellationToken) =>
        {
            if (!SpendingScope.IsValid(from, to))
                return Results.BadRequest("Select a valid date range of up to 366 days.");

            var userId = principal.GetUserId();
            var scope = await analytics.ResolveScopeAsync(userId, from, to, account, cancellationToken);
            return Results.Ok(await insightsService.GenerateInsightsAsync(userId, scope, cancellationToken));
        }).RequireAuthorization().WithName("GetInsights");
        return routes;
    }
}
