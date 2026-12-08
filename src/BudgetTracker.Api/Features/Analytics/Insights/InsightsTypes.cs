namespace BudgetTracker.Api.Features.Analytics.Insights;

public interface IInsightsService
{
    Task<BudgetInsights> GenerateInsightsAsync(string userId, SpendingScope scope, CancellationToken cancellationToken);
}

public sealed record BudgetInsights(
    string Status, string Summary, IReadOnlyList<InsightFact> Findings, string? Notice = null);

public sealed record InsightFact(
    string Id, string Title, string? Category, decimal Amount, int? Count, DateOnly? From = null, DateOnly? To = null);
