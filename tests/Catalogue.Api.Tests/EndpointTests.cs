using System.Net;
using System.Net.Http.Json;
using Catalogue.Api.Search;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Catalogue.Api.Tests;

public class EndpointTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Search_returns_matching_items()
    {
        var results = await _client.GetFromJsonAsync<List<SearchResult>>("/search?q=mallet");

        Assert.NotNull(results);
        Assert.Equal("SKU-2002", Assert.Single(results).Id);
    }

    [Fact]
    public async Task Search_without_a_query_is_a_bad_request()
    {
        var response = await _client.GetAsync("/search");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_item_is_not_found()
    {
        var response = await _client.GetAsync("/items/SKU-9999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
