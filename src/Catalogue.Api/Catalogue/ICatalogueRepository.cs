namespace Catalogue.Api.Catalogue;

public interface ICatalogueRepository
{
    IReadOnlyList<CatalogueItem> GetAll();

    CatalogueItem? FindById(string id);
}
