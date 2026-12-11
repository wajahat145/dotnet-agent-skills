using Catalogue.Api.Catalogue;

namespace Catalogue.Api.Search;

public static class SearchResultMapper
{
    public static SearchResult ToResult(CatalogueItem item, int score) =>
        new(item.Id, item.Name, item.Price, item.Stock > 0, score);
}
