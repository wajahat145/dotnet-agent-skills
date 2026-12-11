using Catalogue.Api.Catalogue;
using Catalogue.Api.Search;

namespace Catalogue.Api.Tests;

// Edge cases the seven-item demo catalogue cannot reach.
public class SearchBoundaryTests
{
    private static SearchService ServiceWith(params CatalogueItem[] items) => new(new StubRepository(items));

    private static CatalogueItem Item(string id, string name, decimal price = 10m) => new(id, name, "", price, 1);

    private static CatalogueItem[] Widgets(int count) =>
        Enumerable.Range(1, count).Select(n => Item($"W-{n}", $"Widget {n}")).ToArray();

    [Theory]
    [InlineData(SearchService.MaxQueryLength, true)]
    [InlineData(SearchService.MaxQueryLength + 1, false)]
    public void Accepts_a_query_up_to_the_maximum_length(int length, bool accepted)
    {
        var outcome = ServiceWith().Search(new SearchRequest(new string('a', length)));

        Assert.Equal(accepted, outcome.Error is null);
    }

    [Fact]
    public void Rejects_a_limit_of_zero()
    {
        var outcome = ServiceWith().Search(new SearchRequest("widget", Limit: 0));

        Assert.NotNull(outcome.Error);
    }

    [Theory]
    [InlineData(-1, null)]
    [InlineData(null, -1)]
    public void Rejects_either_price_being_negative(int? minPrice, int? maxPrice)
    {
        var outcome = ServiceWith().Search(new SearchRequest("widget", minPrice, maxPrice));

        Assert.NotNull(outcome.Error);
    }

    [Fact]
    public void Keeps_items_priced_exactly_at_the_bounds()
    {
        var service = ServiceWith(Item("A", "Widget A", 5m), Item("B", "Widget B", 9m));

        var outcome = service.Search(new SearchRequest("widget", MinPrice: 5m, MaxPrice: 9m));

        Assert.Equal(["A", "B"], outcome.Results.Select(r => r.Id));
    }

    [Theory]
    [InlineData(null, SearchService.DefaultLimit)]
    [InlineData(SearchService.MaxLimit + 5, SearchService.MaxLimit)]
    public void Applies_the_default_and_maximum_limits(int? requested, int expected)
    {
        var service = ServiceWith(Widgets(SearchService.MaxLimit + 10));

        var outcome = service.Search(new SearchRequest("widget", Limit: requested));

        Assert.Equal(expected, outcome.Results.Count);
    }

    [Fact]
    public void Orders_equal_scores_by_name_not_id()
    {
        var service = ServiceWith(Item("A", "Widget Zebra"), Item("B", "Widget Apple"));

        var outcome = service.Search(new SearchRequest("widget"));

        Assert.Equal(["B", "A"], outcome.Results.Select(r => r.Id));
    }

    [Theory]
    [InlineData("widget WIDGET", 10)]
    [InlineData("blue widget", 20)]
    [InlineData("blue\twidget", 20)]
    public void Scores_each_distinct_word_once(string query, int expectedScore)
    {
        var outcome = ServiceWith(Item("A", "Blue Widget")).Search(new SearchRequest(query));

        Assert.Equal(expectedScore, Assert.Single(outcome.Results).Score);
    }

    private sealed class StubRepository(IReadOnlyList<CatalogueItem> items) : ICatalogueRepository
    {
        public IReadOnlyList<CatalogueItem> GetAll() => items;

        public CatalogueItem? FindById(string id) => items.FirstOrDefault(item => item.Id == id);
    }
}
