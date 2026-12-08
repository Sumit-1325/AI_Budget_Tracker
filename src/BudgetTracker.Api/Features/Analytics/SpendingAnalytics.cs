using BudgetTracker.Api.Features.Transactions;
using BudgetTracker.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace BudgetTracker.Api.Features.Analytics;

public sealed record SpendingScope(
    DateOnly From, DateOnly To, string? Account, string? ImportId = null, string? Period = null);

public sealed record SpendingCategory(string? Name, decimal Amount, int Count);
public sealed record SpendingPeriod(DateOnly From, DateOnly To, decimal Spending);
public sealed record SpendingOverview(
    SpendingScope Scope, string[] Accounts, int TransactionCount, decimal Income, decimal Spending,
    decimal NetCashFlow, SpendingCategory[] Categories, SpendingPeriod[] Periods, UploadedFile[] Imports);

public sealed record SpendingDetails(decimal Amount, int Count, TransactionDto[] Transactions);

public sealed class SpendingAnalytics(BudgetTrackerContext db)
{
    public async Task<SpendingScope> ResolveScopeAsync(
        string userId, TransactionFilter filter, CancellationToken cancellationToken)
    {
        var selection = db.Transactions.AsNoTracking().Where(t => t.UserId == userId)
            .ForSelection(filter.Account, filter.ImportId);
        var period = filter.Period ?? (filter.From == null ? "month" : "custom");
        var (from, to) = await selection.ResolveDatesAsync(filter, period, cancellationToken);
        return new SpendingScope(from, to, filter.Account, filter.ImportId, period);
    }

    public async Task<SpendingOverview> GetOverviewAsync(
        string userId, SpendingScope scope, CancellationToken cancellationToken)
    {
        var options = await db.Transactions.AsNoTracking().Where(t => t.UserId == userId)
            .GetFilterOptionsAsync(cancellationToken);

        var rows = await GetScopedAmounts(userId, scope)
            .GroupBy(row => new { Day = row.Transaction.Date.Date, Category = row.Transaction.Category })
            .Select(group => new
            {
                group.Key.Day,
                group.Key.Category,
                Count = group.Count(),
                ExpenseCount = group.Count(row => row.Expense > 0),
                Spending = group.Sum(row => row.Expense),
                Income = group.Sum(row => row.Income)
            }).ToListAsync(cancellationToken);

        var categories = rows.Where(row => row.ExpenseCount > 0)
            .GroupBy(row => CategoryName(row.Category), StringComparer.OrdinalIgnoreCase)
            .Select(group => new SpendingCategory(group.Key, group.Sum(row => row.Spending),
                group.Sum(row => row.ExpenseCount)))
            .OrderByDescending(category => category.Amount).ThenBy(category => category.Name).ToArray();
        var spending = rows.Sum(row => row.Spending);
        var income = rows.Sum(row => row.Income);

        var days = rows.GroupBy(row => DateOnly.FromDateTime(row.Day))
            .ToDictionary(group => group.Key, group => group.Sum(row => row.Spending));
        var periods = BuildPeriods(scope, days);

        return new SpendingOverview(scope, options.Accounts, rows.Sum(row => row.Count), income, spending,
            income - spending, categories, periods, options.Imports);
    }

    private static SpendingPeriod[] BuildPeriods(SpendingScope scope, Dictionary<DateOnly, decimal> days)
    {
        var duration = scope.To.DayNumber - scope.From.DayNumber;
        var byYear = duration > 1095;
        var byMonth = !byYear && (scope.Period == "year" || duration > 119);
        var weeklySize = duration < 14 ? 1 : 7;
        var periods = new List<SpendingPeriod>();
        var start = scope.From;

        while (start <= scope.To)
        {
            var endDay = byYear ? new DateOnly(start.Year, 12, 31).DayNumber
                : byMonth ? new DateOnly(start.Year, start.Month, DateTime.DaysInMonth(start.Year, start.Month)).DayNumber
                : start.DayNumber + weeklySize - 1;
            endDay = Math.Min(endDay, scope.To.DayNumber);
            var amount = Enumerable.Range(start.DayNumber, endDay - start.DayNumber + 1)
                .Sum(day => days.GetValueOrDefault(DateOnly.FromDayNumber(day)));
            periods.Add(new SpendingPeriod(start, DateOnly.FromDayNumber(endDay), amount));
            if (endDay == scope.To.DayNumber)
                break;
            start = DateOnly.FromDayNumber(endDay + 1);
        }

        return periods.ToArray();
    }

    private IQueryable<TransactionWithCashFlow> GetScopedAmounts(string userId, SpendingScope scope)
    {
        var ledger = db.Transactions.AsNoTracking().Where(t => t.UserId == userId);
        return ledger.ForSelection(scope.Account, scope.ImportId).Between(scope.From, scope.To).WithCashFlow(ledger);
    }

    public async Task<SpendingDetails> GetDetailsAsync(
        string userId, SpendingScope scope, string? category, string? merchant, CancellationToken cancellationToken)
    {
        var rows = GetScopedAmounts(userId, scope).Where(row => row.Expense > 0);
        if (category != null)
        {
            var normalized = category.Trim().ToLowerInvariant();
            rows = rows.Where(row => row.Transaction.Category != null &&
                row.Transaction.Category.Trim().ToLower() == normalized);
        }
        else if (merchant == null)
        {
            rows = rows.Where(row => row.Transaction.Category == null || row.Transaction.Category.Trim() == "");
        }

        if (merchant != null)
        {
            var normalized = merchant.Trim().ToLowerInvariant();
            rows = rows.Where(row => row.Transaction.Description.ToLower().Contains(normalized));
        }

        var totals = await rows.GroupBy(_ => 1)
            .Select(group => new { Amount = group.Sum(row => row.Expense), Count = group.Count() })
            .SingleOrDefaultAsync(cancellationToken);
        if (totals == null)
            return new SpendingDetails(0, 0, []);

        var transactions = await rows.OrderByDescending(row => row.Transaction.Date)
            .ThenBy(row => row.Transaction.Id).Take(5).ReadForDisplayAsync(cancellationToken);
        return new SpendingDetails(totals.Amount, totals.Count, transactions.ToArray());
    }

    private static string? CategoryName(string? category) =>
        string.IsNullOrWhiteSpace(category) ? null : category.Trim();

}
