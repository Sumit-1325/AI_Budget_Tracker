using BudgetTracker.Api.Features.Analytics;
using BudgetTracker.Api.Features.Transactions;

namespace BudgetTracker.Api.Features.Intelligence.Query;

public interface IQueryAssistantService
{
    Task<QueryResponse> ProcessQueryAsync(QueryRequest request, string userId, CancellationToken cancellationToken);
}

public sealed record QueryRequest(
    string Query, DateOnly? From, DateOnly? To, string? Account,
    string? ImportId = null, string? Period = null, DateOnly? Anchor = null)
{
    internal TransactionFilter ToFilter() => new()
    {
        From = From, To = To, Account = Account, ImportId = ImportId, Period = Period, Anchor = Anchor
    };
}

public sealed record QueryResponse(
    string Status,
    string Answer,
    decimal? Amount = null,
    TransactionDto[]? Transactions = null,
    SpendingCategory[]? Categories = null,
    string? Notice = null);
