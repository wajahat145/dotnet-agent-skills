namespace Catalogue.Api.Search;

public sealed record SearchResult(string Id, string Name, decimal Price, bool InStock, int Score);

public sealed record SearchOutcome(IReadOnlyList<SearchResult> Results, string? Error)
{
    public static SearchOutcome Success(IReadOnlyList<SearchResult> results) => new(results, null);

    public static SearchOutcome Invalid(string error) => new([], error);
}
