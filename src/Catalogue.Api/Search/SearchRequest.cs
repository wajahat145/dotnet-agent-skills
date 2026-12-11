namespace Catalogue.Api.Search;

public sealed record SearchRequest(
    string? Query,
    decimal? MinPrice = null,
    decimal? MaxPrice = null,
    bool InStockOnly = false,
    int? Limit = null);
