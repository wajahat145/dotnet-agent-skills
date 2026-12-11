using Catalogue.Api.Catalogue;
using Catalogue.Api.Search;

namespace Catalogue.Api.Tests;

public class SearchServiceTests
{
    private readonly SearchService _search = new(new InMemoryCatalogueRepository());

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public void Rejects_a_missing_query(string? query)
    {
        var outcome = _search.Search(new SearchRequest(query));

        Assert.NotNull(outcome.Error);
        Assert.Empty(outcome.Results);
    }

    [Fact]
    public void Rejects_a_query_that_is_too_long()
    {
        var outcome = _search.Search(new SearchRequest(new string('a', 500)));

        Assert.NotNull(outcome.Error);
    }

    [Fact]
    public void Rejects_a_minimum_price_above_the_maximum()
    {
        var outcome = _search.Search(new SearchRequest("drill", MinPrice: 100, MaxPrice: 10));

        Assert.NotNull(outcome.Error);
    }

    [Fact]
    public void Finds_an_item_by_its_id_in_any_case()
    {
        var outcome = _search.Search(new SearchRequest("sku-2001"));

        var result = Assert.Single(outcome.Results);
        Assert.Equal("Claw Hammer", result.Name);
    }

    [Fact]
    public void Ranks_name_matches_above_description_matches()
    {
        var names = _search.Search(new SearchRequest("drill")).Results.Select(r => r.Name).ToList();

        Assert.Equal(["Cordless Drill", "Hammer Drill", "Drill Bit Set", "Work Light"], names);
    }

    [Fact]
    public void Filters_by_price_range()
    {
        var outcome = _search.Search(new SearchRequest("drill", MinPrice: 30, MaxPrice: 100));

        Assert.All(outcome.Results, r => Assert.InRange(r.Price, 30m, 100m));
        Assert.NotEmpty(outcome.Results);
    }

    [Fact]
    public void Can_hide_items_that_are_out_of_stock()
    {
        var outcome = _search.Search(new SearchRequest("drill", InStockOnly: true));

        Assert.DoesNotContain(outcome.Results, r => r.Name == "Hammer Drill");
        Assert.All(outcome.Results, r => Assert.True(r.InStock));
    }

    [Fact]
    public void Returns_no_more_than_the_limit()
    {
        var outcome = _search.Search(new SearchRequest("drill", Limit: 2));

        Assert.Equal(2, outcome.Results.Count);
    }
}
