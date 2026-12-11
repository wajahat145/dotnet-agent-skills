using Catalogue.Api.Catalogue;

namespace Catalogue.Api.Search;

public sealed class SearchService(ICatalogueRepository repository)
{
    public const int MaxQueryLength = 100;
    public const int DefaultLimit = 10;
    public const int MaxLimit = 50;

    private const int ExactIdScore = 100;
    private const int NameTokenScore = 10;
    private const int DescriptionTokenScore = 1;

    public SearchOutcome Search(SearchRequest request)
    {
        var query = request.Query?.Trim() ?? string.Empty;
        var limit = request.Limit ?? DefaultLimit;

        if (query.Length == 0)
        {
            return SearchOutcome.Invalid("Query is required.");
        }

        if (query.Length > MaxQueryLength)
        {
            return SearchOutcome.Invalid($"Query must be {MaxQueryLength} characters or fewer.");
        }

        if (limit < 1)
        {
            return SearchOutcome.Invalid("Limit must be at least 1.");
        }

        if (request.MinPrice < 0 || request.MaxPrice < 0)
        {
            return SearchOutcome.Invalid("Prices cannot be negative.");
        }

        if (request.MinPrice > request.MaxPrice)
        {
            return SearchOutcome.Invalid("Minimum price cannot exceed maximum price.");
        }

        var tokens = query
            .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        var results = repository.GetAll()
            .Where(item => request.MinPrice is null || item.Price >= request.MinPrice)
            .Where(item => request.MaxPrice is null || item.Price <= request.MaxPrice)
            .Where(item => !request.InStockOnly || item.Stock > 0)
            .Select(item => (Item: item, Score: Score(item, query, tokens)))
            .Where(match => match.Score > 0)
            .OrderByDescending(match => match.Score)
            .ThenBy(match => match.Item.Name, StringComparer.OrdinalIgnoreCase)
            .Take(Math.Min(limit, MaxLimit))
            .Select(match => SearchResultMapper.ToResult(match.Item, match.Score))
            .ToList();

        return SearchOutcome.Success(results);
    }

    private static int Score(CatalogueItem item, string query, IReadOnlyList<string> tokens)
    {
        if (string.Equals(item.Id, query, StringComparison.OrdinalIgnoreCase))
        {
            return ExactIdScore;
        }

        var score = 0;

        foreach (var token in tokens)
        {
            if (item.Name.Contains(token, StringComparison.OrdinalIgnoreCase))
            {
                score += NameTokenScore;
            }

            if (item.Description.Contains(token, StringComparison.OrdinalIgnoreCase))
            {
                score += DescriptionTokenScore;
            }
        }

        return score;
    }
}
