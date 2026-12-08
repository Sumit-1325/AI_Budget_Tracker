using System.Security.Claims;
using BudgetTracker.Api.Auth;
using BudgetTracker.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace BudgetTracker.Api.Features.Transactions.List;

public static class TransactionListApi
{
    public static IEndpointRouteBuilder MapTransactionListEndpoint(this IEndpointRouteBuilder routes)
    {
        routes.MapGet("/filters", async (BudgetTrackerContext db, ClaimsPrincipal principal,
            CancellationToken cancellationToken) =>
        {
            var userId = principal.GetUserId();
            var options = await db.Transactions.AsNoTracking().Where(t => t.UserId == userId)
                .GetFilterOptionsAsync(cancellationToken);
            return Results.Ok(options);
        });

        routes.MapGet("/", async (BudgetTrackerContext db, ClaimsPrincipal claimsPrincipal,
            [AsParameters] TransactionFilter filter, CancellationToken cancellationToken, int page = 1, int pageSize = 20) =>
        {
            if (!filter.IsValid()) return Results.BadRequest(TransactionFilters.InvalidPeriod);
            if (page < 1) page = 1;
            if (pageSize < 1 || pageSize > 100) pageSize = 20;

            var userId = claimsPrincipal.GetUserId();
            var ledger = db.Transactions.AsNoTracking().Where(t => t.UserId == userId);
            var selection = ledger.ForSelection(filter.Account, filter.ImportId);
            var period = filter.Period ?? "all";
            if (filter.From != null || period != "all")
            {
                var (from, to) = await selection.ResolveDatesAsync(filter, period, cancellationToken);
                selection = selection.Between(from, to);
            }
            var totalCount = await selection.CountAsync(cancellationToken);
            var offset = ((long)page - 1) * pageSize;

            List<TransactionDto> items = [];
            if (offset < totalCount)
            {
                var pageRows = selection
                    .OrderByDescending(t => t.Date)
                    .ThenByDescending(t => t.ImportedAt)
                    .ThenBy(t => t.Id)
                    .Skip((int)offset)
                    .Take(pageSize);

                items = await pageRows.WithCashFlow(ledger).ReadForDisplayAsync(cancellationToken);
            }

            return Results.Ok(new PagedResult<TransactionDto>
            {
                Items = items,
                TotalCount = totalCount,
                Page = page,
                PageSize = pageSize
            });
        });

        return routes;
    }
}
