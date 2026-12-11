namespace Catalogue.Api.Catalogue;

public sealed record CatalogueItem(string Id, string Name, string Description, decimal Price, int Stock);
