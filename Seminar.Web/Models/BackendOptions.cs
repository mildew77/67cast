namespace Seminar.Web.Models;

public sealed class BackendOptions
{
    public const string SectionName = "Backend";

    public string? ApiBaseUrl { get; init; }
    public bool UseMockFallback { get; init; } = true;
}
