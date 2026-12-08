using BudgetTracker.Api.Features.Transactions;
using BudgetTracker.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace BudgetTracker.Api.Features.Analytics;

public sealed record SpendingScope(DateOnly From, DateOnly To, string? Account)
{
    public static bool IsValid(DateOnly? from, DateOnly? to) =>
        (from, to) switch
        {
            (null, null) => true,
            ({ } start, { } end) => end >= start && end.DayNumber - start.DayNumber < 366
                                   && end < DateOnly.MaxValue,
            _ => false
        };
}

public sealed record SpendingCategory(string? Name, decimal Amount, int Count);
public sealed record SpendingPeriod(DateOnly From, DateOnly To, decimal Spending);
public sealed record SpendingOverview(
    SpendingScope Scope, string[] Accounts, int TransactionCount, decimal Income, decimal Spending,
    decimal NetCashFlow, SpendingCategory[] Categories, SpendingPeriod[] Periods);

public sealed record SpendingDetails(decimal Amount, int Count, TransactionDto[] Transactions);

public sealed class SpendingAnalytics(BudgetTrackerContext db)
{
    public async Task<SpendingScope> ResolveScopeAsync(
        string userId, DateOnly? from, DateOnly? to, string? account, CancellationToken cancellationToken)
    {
        if (from is { } start && to is { } end)
            return new SpendingScope(start, end, account);

        var latest = await db.Transactions.Where(t => t.UserId == userId && (account == null || t.Account == account))
            .MaxAsync(t => (DateTime?)t.Date, cancellationToken);
        var anchor = DateOnly.FromDateTime(latest ?? DateTime.UtcNow);
        var month = new DateOnly(anchor.Year, anchor.Month, 1);
        return new SpendingScope(month, month.AddDays(DateTime.DaysInMonth(month.Year, month.Month) - 1), account);
    }

    public async Task<SpendingOverview> GetOverviewAsync(
        string userId, SpendingScope scope, CancellationToken cancellationToken)
    {
        var accounts = await db.Transactions.Where(t => t.UserId == userId && t.Account != "")
            .Select(t => t.Account).Distinct().OrderBy(account => account).ToArrayAsync(cancellationToken);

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
        var periods = new List<SpendingPeriod>();
        var bucketSize = scope.To.DayNumber - scope.From.DayNumber < 14 ? 1 : 7;
        for (var day = scope.From.DayNumber; day <= scope.To.DayNumber; day += bucketSize)
        {
            var last = Math.Min(day + bucketSize - 1, scope.To.DayNumber);
            var amount = Enumerable.Range(day, last - day + 1)
                .Sum(number => days.GetValueOrDefault(DateOnly.FromDayNumber(number)));
            periods.Add(new SpendingPeriod(DateOnly.FromDayNumber(day), DateOnly.FromDayNumber(last), amount));
        }

        return new SpendingOverview(scope, accounts, rows.Sum(row => row.Count), income, spending,
            income - spending, categories, periods.ToArray());
    }

    // Legacy imports store only the signed amount. Infer the convention per import,
    // using the entire import so switching dates cannot change a row's direction.
    private IQueryable<ScopedAmount> GetScopedAmounts(string userId, SpendingScope scope)
    {
        var start = scope.From.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var end = scope.To.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var ledger = db.Transactions.AsNoTracking().Where(t => t.UserId == userId);
        return from t in ledger
               where t.Date >= start && t.Date < end && (scope.Account == null || t.Account == scope.Account)
               let signed = ledger.Any(other => other.Account == t.Account
                   && other.ImportSessionHash == t.ImportSessionHash && other.Amount < 0)
               select new ScopedAmount
               {
                   Transaction = t,
                   Expense = t.Amount < 0 ? -t.Amount : signed ? 0 : t.Amount,
                   Income = signed && t.Amount > 0 ? t.Amount : 0
               };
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
            .ThenBy(row => row.Transaction.Id).Take(5).Select(row => row.Transaction)
            .ToListAsync(cancellationToken);
        return new SpendingDetails(totals.Amount, totals.Count, transactions.Select(t => t.MapToDto()).ToArray());
    }

    private static string? CategoryName(string? category) =>
        string.IsNullOrWhiteSpace(category) ? null : category.Trim();

    private sealed class ScopedAmount
    {
        public required Transaction Transaction { get; init; }
        public decimal Expense { get; init; }
        public decimal Income { get; init; }
    }
}
