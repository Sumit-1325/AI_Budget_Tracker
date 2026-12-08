using System.Security.Claims;
using BudgetTracker.Api.Auth;
using BudgetTracker.Api.Features.Analytics;
using Microsoft.AspNetCore.Mvc;

namespace BudgetTracker.Api.Features.Intelligence.Query;

public static class QueryApi
{
    public static IEndpointRouteBuilder MapQueryEndpoints(this IEndpointRouteBuilder routes)
    {
        var queryGroup = routes.MapGroup("/query")
            .WithTags("Query Assistant")
            .RequireAuthorization();

        queryGroup.MapPost("/ask", async (
            [FromBody] QueryRequest request,
            IQueryAssistantService queryService,
            ClaimsPrincipal claimsPrincipal, CancellationToken cancellationToken) =>
        {
            var userId = claimsPrincipal.GetUserId();
            if (string.IsNullOrWhiteSpace(userId))
            {
                return Results.Unauthorized();
            }

            if (!SpendingScope.IsValid(request.From, request.To))
            {
                return Results.BadRequest("Select a valid date range of up to 366 days.");
            }

            var response = await queryService.ProcessQueryAsync(request, userId, cancellationToken);
            return Results.Ok(response);
        })
        .WithName("AskQuery")
        .WithSummary("Ask a natural language question about your finances")
        .WithDescription("Look up spending by category or merchant in the selected date range and account.")
        .Produces<QueryResponse>()
        .ProducesProblem(400)
        .ProducesProblem(401);

        return routes;
    }
}
