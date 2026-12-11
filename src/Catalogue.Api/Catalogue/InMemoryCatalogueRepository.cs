namespace Catalogue.Api.Catalogue;

public sealed class InMemoryCatalogueRepository : ICatalogueRepository
{
    private static readonly IReadOnlyList<CatalogueItem> Items =
    [
        new("SKU-1001", "Cordless Drill", "18V drill driver with two batteries", 129.00m, 14),
        new("SKU-1002", "Hammer Drill", "Corded drill for masonry and concrete", 89.50m, 0),
        new("SKU-1003", "Drill Bit Set", "Twenty piece set for wood, metal and masonry", 24.99m, 120),
        new("SKU-2001", "Claw Hammer", "Steel hammer with a fibreglass handle", 15.00m, 62),
        new("SKU-2002", "Rubber Mallet", "Soft face hammer for tiles and flat-pack furniture", 11.25m, 8),
        new("SKU-3001", "Work Light", "Rechargeable LED light that uses 18V drill batteries", 42.00m, 5),
        new("SKU-4001", "Safety Glasses", "Clear anti-fog lenses", 7.50m, 300),
    ];

    public IReadOnlyList<CatalogueItem> GetAll() => Items;

    public CatalogueItem? FindById(string id) =>
        Items.FirstOrDefault(item => string.Equals(item.Id, id, StringComparison.OrdinalIgnoreCase));
}
