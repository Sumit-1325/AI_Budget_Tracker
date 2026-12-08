using System.ClientModel;
using System.ClientModel.Primitives;
using Azure.AI.OpenAI;
using OpenAI;
using BudgetTracker.Api.AntiForgery;
using BudgetTracker.Api.Auth;
using BudgetTracker.Api.Features.Analytics;
using BudgetTracker.Api.Features.Analytics.Insights;
using BudgetTracker.Api.Features.Intelligence;
using BudgetTracker.Api.Features.Intelligence.Query;
using BudgetTracker.Api.Features.Intelligence.Recommendations;
using BudgetTracker.Api.Features.Intelligence.Search;
using BudgetTracker.Api.Features.Intelligence.Tools;
using BudgetTracker.Api.Features.Transactions;
using BudgetTracker.Api.Features.Transactions.Import.Processing;
using BudgetTracker.Api.Features.Transactions.Import.Enhancement;
using BudgetTracker.Api.Features.Transactions.Import.Detection;
using BudgetTracker.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.AI;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new Microsoft.OpenApi.OpenApiInfo
    {
        Title = "Budget Tracker API",
        Version = "v1",
        Description = "A minimal API for budget tracking with user authentication"
    });

    // Add API Key authentication
    c.AddSecurityDefinition("ApiKey", new Microsoft.OpenApi.OpenApiSecurityScheme
    {
        Description = "API Key needed to access the endpoints. Enter your API key in the text input below.",
        In = Microsoft.OpenApi.ParameterLocation.Header,
        Name = "X-API-Key",
        Type = Microsoft.OpenApi.SecuritySchemeType.ApiKey,
        Scheme = "ApiKeyScheme"
    });

    // Make API Key required for all endpoints
    c.AddSecurityRequirement(document => new Microsoft.OpenApi.OpenApiSecurityRequirement
    {
        [new Microsoft.OpenApi.OpenApiSecuritySchemeReference("ApiKey", document)] = new List<string>()
    });
});

// Add Entity Framework with pgvector support
builder.Services.AddDbContext<BudgetTrackerContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"),
        o => o.UseVector()));

// Add CSV Import Service
builder.Services.AddScoped<CsvImporter>();

// Add Image Import Service
builder.Services.AddScoped<IImageImporter, ImageImporter>();

// Add CSV Structure Detection Services
builder.Services.AddScoped<ICsvStructureDetector, CsvStructureDetector>();
builder.Services.AddScoped<ICsvDetector, CsvDetector>();
builder.Services.AddScoped<ICsvAnalyzer, CsvAnalyzer>();

// Add Auth with multiple schemes
builder.Services.AddAuthorization(options =>
{
    options.DefaultPolicy = new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder()
        .AddAuthenticationSchemes("Identity.Application", "StaticApiKey")
        .RequireAuthenticatedUser()
        .Build();
});

// Add Identity
builder.Services
    .AddIdentityApiEndpoints<ApplicationUser>()
    .AddEntityFrameworkStores<BudgetTrackerContext>();

// Configure Static API Keys
builder.Services.Configure<StaticApiKeysConfiguration>(
    builder.Configuration.GetSection(StaticApiKeysConfiguration.SectionName));

// Add Static API Key Authentication
builder.Services.AddAuthentication()
    .AddScheme<StaticApiKeyAuthenticationSchemeOptions, StaticApiKeyAuthenticationHandler>("StaticApiKey", options =>
    {
        var staticApiKeysConfig = builder.Configuration.GetSection(StaticApiKeysConfiguration.SectionName).Get<StaticApiKeysConfiguration>();
        if (staticApiKeysConfig?.Keys != null)
        {
            // Map each configured API key to its associated user ID
            foreach (var keyConfig in staticApiKeysConfig.Keys)
            {
                var apiKey = keyConfig.Key;
                var keyInfo = keyConfig.Value;
                options.ValidApiKeys[apiKey] = keyInfo.UserId;
            }
        }
    });

// Add Anti-forgery services
builder.Services.AddAntiforgery(options =>
{
    options.SuppressXFrameOptionsHeader = false;
});

// Add CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowLocalDevelopment", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173", "http://localhost:3001") // TODO: Update with configurable origins
            .AllowCredentials()
            .AllowAnyMethod()
            .AllowAnyHeader();
    });
});

// Configure Azure AI / OpenAI-compatible provider
builder.Services.Configure<AzureAiConfiguration>(
    builder.Configuration.GetSection(AzureAiConfiguration.SectionName));

static OpenAIClient CreateOpenAiClient(AzureAiConfiguration config)
{
    if (string.IsNullOrWhiteSpace(config.Endpoint) || string.IsNullOrWhiteSpace(config.ApiKey))
    {
        throw new InvalidOperationException(
            "AI configuration is missing. Please configure AzureAI:Endpoint and AzureAI:ApiKey.");
    }

    var endpointUri = new Uri(config.Endpoint);
    var credential = new ApiKeyCredential(config.ApiKey);

    // Use AzureOpenAIClient for Azure OpenAI endpoints; otherwise use OpenAI-compatible endpoint
    if (endpointUri.Host.EndsWith(".openai.azure.com", StringComparison.OrdinalIgnoreCase) ||
        endpointUri.Host.EndsWith(".cognitiveservices.azure.com", StringComparison.OrdinalIgnoreCase))
    {
        return new AzureOpenAIClient(endpointUri, credential);
    }

    var options = new OpenAIClientOptions
    {
        Endpoint = endpointUri,
        Transport = new HttpClientPipelineTransport(new HttpClient(new GeminiThoughtSignatureHandler()))
    };

    return new OpenAIClient(credential, options);
}

builder.Services.AddSingleton<OpenAIClient>(sp =>
    CreateOpenAiClient(sp.GetRequiredService<IOptions<AzureAiConfiguration>>().Value));

// Register IChatClient
builder.Services.AddSingleton<IChatClient>(sp =>
{
    var config = sp.GetRequiredService<IOptions<AzureAiConfiguration>>().Value;
    return sp.GetRequiredService<OpenAIClient>()
        .GetChatClient(config.DeploymentName)
        .AsIChatClient();
});

// Register IEmbeddingGenerator using Microsoft.Extensions.AI
builder.Services.AddSingleton<IEmbeddingGenerator<string, Embedding<float>>>(sp =>
{
    var config = sp.GetRequiredService<IOptions<AzureAiConfiguration>>().Value;
    return sp.GetRequiredService<OpenAIClient>()
        .GetEmbeddingClient(config.EmbeddingDeploymentName)
        .AsIEmbeddingGenerator();
});

// Register enhancement service
builder.Services.AddScoped<ITransactionEnhancer, TransactionEnhancer>();

// Register embedding services
builder.Services.AddScoped<IAzureEmbeddingService, AzureEmbeddingService>();
builder.Services.AddHostedService<EmbeddingBackgroundService>();

// Register semantic search and query assistant services
builder.Services.AddScoped<ISemanticSearchService, SemanticSearchService>();
builder.Services.AddScoped<IQueryAssistantService, QueryAssistantService>();

// Register analytics services
builder.Services.AddScoped<SpendingAnalytics>();
builder.Services.AddScoped<IInsightsService, AzureAiInsightsService>();

// Register recommendation services
builder.Services.AddScoped<IRecommendationRepository, RecommendationAgent>();
builder.Services.AddScoped<IRecommendationWorker, RecommendationProcessor>();
builder.Services.AddHostedService<RecommendationBackgroundService>();

// Register tool services for agentic recommendations
builder.Services.AddScoped<AgentContext>();
builder.Services.AddScoped<IAgentContext>(sp => sp.GetRequiredService<AgentContext>());
builder.Services.AddScoped<SearchTransactionsTool>();
builder.Services.AddScoped<GetCategorySpendingTool>();
builder.Services.AddScoped<IToolRegistry, ToolRegistry>();

var app = builder.Build();

// Apply migrations at startup
// This is suitable for development but not recommended for production scenarios.
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var context = scope.ServiceProvider.GetRequiredService<BudgetTrackerContext>();
    context.Database.Migrate();
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwagger();
    app.UseSwaggerUI();
    app.UseHttpsRedirection();
    app.UseCors("AllowLocalDevelopment");
}

app.UseAuthentication();
app.UseAuthorization();
app.UseAntiforgery();

// Map feature endpoints
app.MapGet("/", () => "API");
app
    .MapGroup("/api")
    .MapAntiForgeryEndpoints()
    .MapAuthEndpoints()
    .MapTransactionEndpoints()
    .MapIntelligenceEndpoints()
    .MapAnalyticsEndpoints();

app.Run();
