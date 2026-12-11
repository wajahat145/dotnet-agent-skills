using Catalogue.Api.Catalogue;
using Catalogue.Api.Search;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<ICatalogueRepository, InMemoryCatalogueRepository>();
builder.Services.AddSingleton<SearchService>();

var app = builder.Build();

app.MapGet("/search", (
    SearchService search,
    string? q,
    decimal? minPrice,
    decimal? maxPrice,
    bool? inStock,
    int? limit) =>
{
    var outcome = search.Search(new SearchRequest(q, minPrice, maxPrice, inStock ?? false, limit));

    return outcome.Error is null
        ? Results.Ok(outcome.Results)
        : Results.Problem(outcome.Error, statusCode: StatusCodes.Status400BadRequest);
});

app.MapGet("/items/{id}", (ICatalogueRepository repository, string id) =>
    repository.FindById(id) is { } item ? Results.Ok(item) : Results.NotFound());

app.Run();

public partial class Program;
