using System.Net;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Salmandyar.Infrastructure.Services.Ads;
using Xunit;

namespace Salmandyar.API.Tests;

/// <summary>
/// تست‌های ساختار درخواست ارسال پیام به Bot API بله.
/// اصلاح مهم: شناسه عددی chat_id باید به‌صورت عدد JSON ارسال شود؛ در غیر این صورت
/// بله خطای «Bad Request: no such group or user» برمی‌گرداند. همچنین بله گاهی شناسه را
/// فقط با پیشوند خاص (-100&lt;id&gt; یا -&lt;id&gt;) می‌پذیرد؛ لذا شکل‌های جایگزین آزموده می‌شوند.
/// </summary>
public sealed class BaleChatIdTests
{
    [Fact]
    public async Task SendMessageAsync_NumericChatId_IsSentAsJsonNumber()
    {
        var handler = new RecordingHandler();
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        var result = await client.SendMessageAsync("123:ABC", "-100123456789", "سلام");

        Assert.True(result.Success);
        Assert.NotNull(handler.LastRequestBody);
        Assert.Contains("\"chat_id\":-100123456789", handler.LastRequestBody);
        Assert.DoesNotContain("\"chat_id\":\"", handler.LastRequestBody);
    }

    [Fact]
    public async Task SendMessageAsync_UsernameWithoutAt_IsSentAsStringWithAt()
    {
        var handler = new RecordingHandler();
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        await client.SendMessageAsync("123:ABC", "mychannel", "سلام");

        Assert.NotNull(handler.LastRequestBody);
        Assert.Contains("\"chat_id\":\"@mychannel\"", handler.LastRequestBody);
    }

    [Fact]
    public async Task SendMessageAsync_UsernameWithAt_IsPreserved()
    {
        var handler = new RecordingHandler();
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        await client.SendMessageAsync("123:ABC", "@mychannel", "سلام");

        Assert.NotNull(handler.LastRequestBody);
        Assert.Contains("\"chat_id\":\"@mychannel\"", handler.LastRequestBody);
    }

    [Fact]
    public async Task SendMessageAsync_UsesTapiBaleEndpoint()
    {
        var handler = new RecordingHandler();
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        await client.SendMessageAsync("123:ABC", "-100123456789", "سلام");

        Assert.NotNull(handler.LastRequestUri);
        Assert.Equal("https://tapi.bale.ai/bot123:ABC/sendMessage", handler.LastRequestUri!.ToString());
    }

    [Fact]
    public async Task SendMessageAsync_NormalizesPersianDigits()
    {
        var handler = new RecordingHandler();
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        await client.SendMessageAsync("123:ABC", "۱۲۳۴۵", "سلام");

        Assert.NotNull(handler.LastRequestBody);
        Assert.Contains("\"chat_id\":12345", handler.LastRequestBody);
    }

    [Fact]
    public async Task SendMessageAsync_RetriesAlternateIdentifierForms_WhenBaleRejectsFirst()
    {
        var handler = new RecordingHandler();
        handler.EnqueueError("Bad Request: no such group or user");
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        var result = await client.SendMessageAsync("123:ABC", "4829104829", "سلام");

        Assert.True(result.Success);
        Assert.Equal(2, handler.RequestBodies.Count);
        Assert.Contains("\"chat_id\":4829104829", handler.RequestBodies[0]);
        Assert.Contains("\"chat_id\":-1004829104829", handler.RequestBodies[1]);
    }

    [Fact]
    public async Task SendMessageAsync_DoesNotRetry_OnNonResolutionError()
    {
        var handler = new RecordingHandler();
        handler.EnqueueError("Forbidden: bot is not an administrator of the channel");
        var client = new AdBaleClient(new FakeHttpClientFactory(handler), NullLogger<AdBaleClient>.Instance);

        var result = await client.SendMessageAsync("123:ABC", "4829104829", "سلام");

        Assert.False(result.Success);
        Assert.Single(handler.RequestBodies);
    }

    private sealed class FakeHttpClientFactory : IHttpClientFactory
    {
        private readonly HttpMessageHandler _handler;

        public FakeHttpClientFactory(HttpMessageHandler handler) => _handler = handler;

        public HttpClient CreateClient(string name) => new(_handler, disposeHandler: false);
    }

    private sealed class RecordingHandler : HttpMessageHandler
    {
        private readonly Queue<HttpResponseMessage> _scriptedResponses = new();

        public string? LastRequestBody { get; private set; }
        public Uri? LastRequestUri { get; private set; }
        public List<string> RequestBodies { get; } = new();

        /// <summary>ثبت یک پاسخ خطای بله (به‌ترتیب مصرف).</summary>
        public void EnqueueError(string description)
        {
            var body = $"{{\"ok\":false,\"error_code\":400,\"description\":\"{description}\"}}";
            _scriptedResponses.Enqueue(new HttpResponseMessage(HttpStatusCode.BadRequest)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            });
        }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastRequestUri = request.RequestUri;
            LastRequestBody = request.Content is null
                ? null
                : await request.Content.ReadAsStringAsync(cancellationToken);
            RequestBodies.Add(LastRequestBody ?? string.Empty);

            if (_scriptedResponses.Count > 0)
            {
                return _scriptedResponses.Dequeue();
            }

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent("{\"ok\":true,\"result\":{\"message_id\":1}}", Encoding.UTF8, "application/json")
            };
        }
    }
}
