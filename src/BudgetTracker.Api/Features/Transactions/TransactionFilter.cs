using Microsoft.EntityFrameworkCore;

namespace BudgetTracker.Api.Features.Transactions;

public sealed class TransactionFilter
{
    public DateOnly? From { get; init; }
    public DateOnly? To { get; init; }
    public string? Account { get; init; }
    public string? ImportId { get; init; }
    public string? Period { get; init; }
    public DateOnly? Anchor { get; init; }

    public bool IsValid() =>
        Period is null or "week" or "month" or "year" or "all" or "custom" &&
        (From, To) switch
        {
            (null, null) => Period != "custom",
            ({ } start, { } end) => end >= start && end < DateOnly.MaxValue &&
                                   (Period == "all" || end.DayNumber - start.DayNumber < 366),
            _ => false
        };
}

public sealed record UploadedFile(
    string Id, string? Account, DateTime UploadedAt, DateOnly FirstDate, DateOnly LastDate, int Count);

public sealed record TransactionFilterOptions(string[] Accounts, UploadedFile[] Imports);

internal static class TransactionFilters
{
    private const string EarlierImports = "unbatched";
    public const string InvalidPeriod = "Choose a valid period or a custom range of up to 366 days.";

    public static IQueryable<Transaction> ForSelection(
        this IQueryable<Transaction> ledger, string? account, string? importId)
    {
        if (!string.IsNullOrEmpty(account))
            ledger = ledger.Where(transaction => transaction.Account == account);

        return importId switch
        {
            null or "" => ledger,
            EarlierImports => ledger.Where(transaction => transaction.ImportSessionHash == null ||
                                                          transaction.ImportSessionHash == ""),
            _ => ledger.Where(transaction => transaction.ImportSessionHash == importId)
        };
    }

    public static IQueryable<Transaction> Between(
        this IQueryable<Transaction> ledger, DateOnly from, DateOnly to)
    {
        var start = from.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var end = to.AddDays(1).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        return ledger.Where(transaction => transaction.Date >= start && transaction.Date < end);
    }

    public static async Task<(DateOnly From, DateOnly To)> ResolveDatesAsync(
        this IQueryable<Transaction> selection, TransactionFilter filter, string period, CancellationToken cancellationToken)
    {
        if (filter.From is { } from && filter.To is { } to)
            return (from, to);

        if (period == "all")
        {
            var bounds = await selection.GroupBy(_ => 1)
                .Select(group => new { First = group.Min(t => t.Date), Last = group.Max(t => t.Date) })
                .SingleOrDefaultAsync(cancellationToken);
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            return bounds == null ? (today, today) :
                (DateOnly.FromDateTime(bounds.First), DateOnly.FromDateTime(bounds.Last));
        }

        var anchor = filter.Anchor;
        if (anchor == null)
        {
            var latest = await selection.MaxAsync(transaction => (DateTime?)transaction.Date, cancellationToken);
            anchor = DateOnly.FromDateTime(latest ?? DateTime.UtcNow);
        }

        // Keep bounds representable for inclusive date filters, including at the calendar edges.
        var date = DateOnly.FromDayNumber(Math.Clamp(anchor.Value.DayNumber, 6, DateOnly.MaxValue.DayNumber - 1));
        return period switch
        {
            "week" => (date.AddDays(-6), date),
            "year" => (new DateOnly(date.Year, 1, 1),
                DateOnly.FromDayNumber(Math.Min(new DateOnly(date.Year, 12, 31).DayNumber, DateOnly.MaxValue.DayNumber - 1))),
            _ => (new DateOnly(date.Year, date.Month, 1),
                DateOnly.FromDayNumber(Math.Min(new DateOnly(date.Year, date.Month,
                    DateTime.DaysInMonth(date.Year, date.Month)).DayNumber, DateOnly.MaxValue.DayNumber - 1)))
        };
    }

    public static async Task<TransactionFilterOptions> GetFilterOptionsAsync(
        this IQueryable<Transaction> ledger, CancellationToken cancellationToken)
    {
        var accounts = await ledger.Where(t => t.Account != "").Select(t => t.Account).Distinct()
            .OrderBy(account => account).ToArrayAsync(cancellationToken);
        var groups = await ledger.GroupBy(t => t.ImportSessionHash ?? "")
            .Select(group => new
            {
                Hash = group.Key,
                Account = group.Min(t => t.Account),
                UploadedAt = group.Max(t => t.ImportedAt),
                First = group.Min(t => t.Date),
                Last = group.Max(t => t.Date),
                Count = group.Count()
            }).OrderByDescending(group => group.UploadedAt).ThenBy(group => group.Hash)
            .ToListAsync(cancellationToken);
        var imports = groups.Select(group => new UploadedFile(
            group.Hash == "" ? EarlierImports : group.Hash,
            group.Hash == "" ? null : group.Account,
            group.UploadedAt, DateOnly.FromDateTime(group.First), DateOnly.FromDateTime(group.Last), group.Count))
            .ToArray();
        return new TransactionFilterOptions(accounts, imports);
    }
}
