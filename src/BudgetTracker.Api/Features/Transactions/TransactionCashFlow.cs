using Microsoft.EntityFrameworkCore;

namespace BudgetTracker.Api.Features.Transactions;

internal static class TransactionCashFlow
{
    public static IQueryable<TransactionWithCashFlow> WithCashFlow(
        this IQueryable<Transaction> transactions, IQueryable<Transaction> ledger)
    {
        // A legacy import with only positive values represents expenses. Check the full
        // import for debit rows so pagination and date filters cannot change its meaning.
        return from transaction in transactions
               let signed = ledger.Any(other => other.UserId == transaction.UserId
                   && other.Account == transaction.Account
                   && other.ImportSessionHash == transaction.ImportSessionHash
                   && other.Amount < 0)
               select new TransactionWithCashFlow
               {
                   Transaction = transaction,
                   Expense = transaction.Amount < 0 ? -transaction.Amount : signed ? 0 : transaction.Amount,
                   Income = signed && transaction.Amount > 0 ? transaction.Amount : 0
               };
    }

    public static async Task<List<TransactionDto>> ReadForDisplayAsync(
        this IQueryable<TransactionWithCashFlow> transactions, CancellationToken cancellationToken)
    {
        var rows = await transactions.ToListAsync(cancellationToken);
        return rows.Select(row => row.Transaction.MapToDto(row.Income - row.Expense)).ToList();
    }
}

internal sealed class TransactionWithCashFlow
{
    public required Transaction Transaction { get; init; }
    public decimal Expense { get; init; }
    public decimal Income { get; init; }
}
