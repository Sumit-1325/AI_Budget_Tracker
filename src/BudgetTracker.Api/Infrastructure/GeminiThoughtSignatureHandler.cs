using System.Collections.Concurrent;
using System.Text;
using System.Text.Json.Nodes;

namespace BudgetTracker.Api.Infrastructure;

/// <summary>
/// Preserves provider-specific tool_call extra_content (such as Gemini thought_signature)
/// across multi-turn OpenAI-compatible tool-calling requests.
/// </summary>
public sealed class GeminiThoughtSignatureHandler : DelegatingHandler
{
    private const int MaxCachedSignatures = 500;
    private readonly ConcurrentDictionary<string, JsonNode> _signatures = new();
    private readonly ConcurrentQueue<string> _insertionOrder = new();

    public GeminiThoughtSignatureHandler() : base(new HttpClientHandler())
    {
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        var isChatCompletion = request.RequestUri?.AbsolutePath
            .EndsWith("/chat/completions", StringComparison.OrdinalIgnoreCase) == true;

        if (isChatCompletion && request.Content != null)
        {
            await InjectToolSignaturesAsync(request, cancellationToken);
        }

        var response = await base.SendAsync(request, cancellationToken);

        if (isChatCompletion && response.IsSuccessStatusCode && response.Content != null)
        {
            await CaptureToolSignaturesAsync(response, cancellationToken);
        }

        return response;
    }

    private async Task InjectToolSignaturesAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken)
    {
        var raw = await request.Content!.ReadAsStringAsync(cancellationToken);
        if (string.IsNullOrWhiteSpace(raw))
        {
            return;
        }

        JsonNode? root;
        try
        {
            root = JsonNode.Parse(raw);
        }
        catch
        {
            return;
        }

        if (root?["messages"] is not JsonArray messages)
        {
            return;
        }

        var modified = false;
        foreach (var message in messages)
        {
            if (message?["tool_calls"] is not JsonArray toolCalls)
            {
                continue;
            }

            foreach (var toolCall in toolCalls)
            {
                var id = toolCall?["id"]?.GetValue<string>();
                if (string.IsNullOrEmpty(id) || toolCall?["extra_content"] != null)
                {
                    continue;
                }

                if (_signatures.TryGetValue(id, out var extraContent) && toolCall is JsonObject tcObj)
                {
                    tcObj["extra_content"] = extraContent.DeepClone();
                    modified = true;
                }
            }
        }

        if (modified)
        {
            request.Content = new StringContent(root.ToJsonString(), Encoding.UTF8, "application/json");
        }
    }

    private async Task CaptureToolSignaturesAsync(
        HttpResponseMessage response,
        CancellationToken cancellationToken)
    {
        var raw = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!string.IsNullOrWhiteSpace(raw))
        {
            try
            {
                var root = JsonNode.Parse(raw);
                if (root?["choices"] is JsonArray choices)
                {
                    foreach (var choice in choices)
                    {
                        if (choice?["message"]?["tool_calls"] is not JsonArray toolCalls)
                        {
                            continue;
                        }

                        foreach (var toolCall in toolCalls)
                        {
                            var id = toolCall?["id"]?.GetValue<string>();
                            var extraContent = toolCall?["extra_content"];
                            if (!string.IsNullOrEmpty(id) && extraContent != null)
                            {
                                StoreSignature(id, extraContent.DeepClone());
                            }
                        }
                    }
                }
            }
            catch
            {
                // Ignore non-JSON or unexpected payloads and still preserve response content.
            }
        }

        var mediaType = response.Content.Headers.ContentType?.MediaType ?? "application/json";
        response.Content = new StringContent(raw, Encoding.UTF8, mediaType);
    }

    private void StoreSignature(string id, JsonNode extraContent)
    {
        if (_signatures.TryAdd(id, extraContent))
        {
            _insertionOrder.Enqueue(id);
            while (_signatures.Count > MaxCachedSignatures && _insertionOrder.TryDequeue(out var oldest))
            {
                _signatures.TryRemove(oldest, out _);
            }
        }
    }
}
