using System.Net.Http.Json;
using BudgetTracker.Api.Features.Analytics;
using BudgetTracker.Api.Features.Analytics.Insights;
using BudgetTracker.Api.Features.Intelligence.Query;
using BudgetTracker.Api.Features.Transactions;
using BudgetTracker.Api.Features.Transactions.List;
using BudgetTracker.Api.Tests.Fixtures;

namespace BudgetTracker.Api.Tests.Analytics;

[Collection("Database")]
public class SpendingEndpointsTests(ApiFixture fixture)
{
    [Fact]
    public async Task Overview_Category_And_Assistant_Agree_In_The_Active_Scope()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var email = $"analytics-{Guid.NewGuid():N}@example.com";
        var user = await fixture.CreateTestUserAsync(email);
        var anotherUser = await fixture.CreateTestUserAsync($"other-{email}");
        using var client = fixture.CreateClient();
        fixture.AuthenticateClient(client, user.Id, email);

        await using (var db = fixture.CreateBudgetTrackerDbContext())
        {
            db.Transactions.AddRange(
                Row(user.Id, "Checking", "signed", 5, -27m, "Groceries"),
                Row(user.Id, "Checking", "signed", 5, -9m, " groceries "),
                Row(user.Id, "Checking", "signed", 6, 100m, null),
                Row(user.Id, "Checking", "signed", 7, -12m, null),
                Row(user.Id, "Checking", "signed", 15, -20m, "Groceries"),
                Row(user.Id, "Checking", "expense-only", 6, 14m, "Groceries"),
                Row(user.Id, "Other account", "other", 5, -60m, "Groceries"),
                Row(anotherUser.Id, "Checking", "signed", 5, -70m, "Groceries"),
                Row(user.Id, "Checking", "one-deposit", 19, 90m, "Income"),
                Row(user.Id, "Checking", "one-deposit", 18, -4m, "Groceries"));
            await db.SaveChangesAsync(cancellationToken);
        }

        const string scope = "from=2026-01-01&to=2026-01-07&account=Checking";
        var overview = Assert.IsType<SpendingOverview>(
            await client.GetFromJsonAsync<SpendingOverview>($"/api/analytics/overview?{scope}", cancellationToken));
        Assert.Equal(100m, overview.Income);
        Assert.Equal(62m, overview.Spending);
        Assert.Equal(38m, overview.NetCashFlow);
        Assert.Equal(overview.Spending, overview.Periods.Sum(period => period.Spending));
        Assert.Contains(overview.Categories, item => item.Name == null && item.Amount == 12m);
        var groceries = Assert.Single(overview.Categories,
            item => string.Equals(item.Name, "Groceries", StringComparison.OrdinalIgnoreCase));

        var details = Assert.IsType<SpendingDetails>(
            await client.GetFromJsonAsync<SpendingDetails>($"/api/analytics/category?{scope}&category=Groceries", cancellationToken));
        using var answerRequest = await client.PostAsJsonAsync("/api/query/ask",
            new QueryRequest("How much did I spend on groceries?", overview.Scope.From, overview.Scope.To, "Checking"), cancellationToken);
        var answer = Assert.IsType<QueryResponse>(await answerRequest.Content.ReadFromJsonAsync<QueryResponse>(cancellationToken));
        Assert.Equal("answered", answer.Status);
        Assert.Equal(50m, groceries.Amount);
        Assert.Equal(groceries.Amount, details.Amount);
        Assert.Equal(groceries.Amount, answer.Amount);
        Assert.Equal(3, details.Count);
        Assert.Equal(50m, -details.Transactions.Sum(item => item.CashFlowAmount));
        Assert.Equal(details.Transactions.Select(item => item.Id), answer.Transactions!.Select(item => item.Id));

        using var missingRequest = await client.PostAsJsonAsync("/api/query/ask",
            new QueryRequest("How much did I spend in category: Travel", overview.Scope.From, overview.Scope.To, "Checking"), cancellationToken);
        var missing = Assert.IsType<QueryResponse>(await missingRequest.Content.ReadFromJsonAsync<QueryResponse>(cancellationToken));
        Assert.Equal("no_data", missing.Status);
        Assert.Null(missing.Amount);

        var list = Assert.IsType<PagedResult<TransactionDto>>(
            await client.GetFromJsonAsync<PagedResult<TransactionDto>>("/api/transactions?pageSize=6", cancellationToken));
        Assert.Equal(9, list.TotalCount);
        var firstPage = Assert.IsType<PagedResult<TransactionDto>>(
            await client.GetFromJsonAsync<PagedResult<TransactionDto>>("/api/transactions?pageSize=1", cancellationToken));
        Assert.Equal(90m, Assert.Single(firstPage.Items).CashFlowAmount);
        Assert.Equal(-14m, Assert.Single(list.Items, item => item.Amount == 14m).CashFlowAmount);
        Assert.Equal(100m, Assert.Single(list.Items, item => item.Amount == 100m).CashFlowAmount);

        const string emptyScope = "from=2026-02-01&to=2026-02-07&account=Checking";
        var insights = Assert.IsType<BudgetInsights>(
            await client.GetFromJsonAsync<BudgetInsights>($"/api/insights?{emptyScope}", cancellationToken));
        Assert.Equal("no_data", insights.Status);
        Assert.Empty(insights.Findings);
    }

    [Fact]
    public async Task Upload_And_Period_Filters_Agree_Across_Endpoints()
    {
        var token = TestContext.Current.CancellationToken;
        var email = $"upload-{Guid.NewGuid():N}@example.com";
        var user = await fixture.CreateTestUserAsync(email);
        var other = await fixture.CreateTestUserAsync($"other-{email}");
        using var client = fixture.CreateClient();
        fixture.AuthenticateClient(client, user.Id, email);

        await using (var db = fixture.CreateBudgetTrackerDbContext())
        {
            var earlier = Row(user.Id, "Checking", "first-file", 2, -15m, "Groceries");
            earlier.Date = new DateTime(2025, 12, 20, 0, 0, 0, DateTimeKind.Utc);
            db.Transactions.AddRange(earlier,
                Row(user.Id, "Checking", "first-file", 2, -10m, "Groceries"),
                Row(user.Id, "Checking", "first-file", 9, -20m, "Groceries"),
                Row(user.Id, "Checking", "second-file", 9, 30m, "Groceries"),
                Row(other.Id, "Checking", "private-file", 9, -99m, "Groceries"));
            await db.SaveChangesAsync(token);
        }

        var options = Assert.IsType<TransactionFilterOptions>(
            await client.GetFromJsonAsync<TransactionFilterOptions>("/api/transactions/filters", token));
        Assert.Equal(2, options.Imports.Length);
        Assert.DoesNotContain(options.Imports, file => file.Id == "private-file");

        const string filter = "period=month&anchor=2026-01-15&importId=first-file";
        var list = Assert.IsType<PagedResult<TransactionDto>>(
            await client.GetFromJsonAsync<PagedResult<TransactionDto>>($"/api/transactions?{filter}&pageSize=1", token));
        Assert.Equal(2, list.TotalCount);
        Assert.Equal(-20m, Assert.Single(list.Items).CashFlowAmount);

        var overview = Assert.IsType<SpendingOverview>(
            await client.GetFromJsonAsync<SpendingOverview>($"/api/analytics/overview?{filter}", token));
        Assert.Equal(30m, overview.Spending);
        Assert.Equal(new DateOnly(2026, 1, 8), overview.Periods[1].From);
        var details = Assert.IsType<SpendingDetails>(
            await client.GetFromJsonAsync<SpendingDetails>($"/api/analytics/category?{filter}&category=Groceries", token));
        Assert.Equal(overview.Spending, details.Amount);

        using var answerRequest = await client.PostAsJsonAsync("/api/query/ask",
            new QueryRequest("What is my total spending?", null, null, null, "first-file",
                "month", new DateOnly(2026, 1, 15)), token);
        var answer = Assert.IsType<QueryResponse>(await answerRequest.Content.ReadFromJsonAsync<QueryResponse>(token));
        Assert.Equal(overview.Spending, answer.Amount);

        var annual = Assert.IsType<SpendingOverview>(await client.GetFromJsonAsync<SpendingOverview>(
            "/api/analytics/overview?period=year&anchor=2026-01-01", token));
        Assert.Equal(60m, annual.Spending);
        Assert.Equal(12, annual.Periods.Length);
        Assert.Equal(new DateOnly(2026, 2, 1), annual.Periods[1].From);

        var all = Assert.IsType<SpendingOverview>(await client.GetFromJsonAsync<SpendingOverview>(
            "/api/analytics/overview?period=all", token));
        Assert.Equal(75m, all.Spending);
        Assert.Equal(4, all.TransactionCount);
    }

    private static Transaction Row(string userId, string account, string import, int day, decimal amount, string? category) =>
        new()
        {
            UserId = userId, Account = account, ImportSessionHash = import,
            Date = new DateTime(2026, 1, day, 0, 0, 0, DateTimeKind.Utc),
            ImportedAt = DateTime.UtcNow,
            Amount = amount, Category = category, Description = category ?? "Uncategorized expense"
        };
}
