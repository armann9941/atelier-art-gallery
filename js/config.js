export const CONFIG = {
  aicBase: "https://api.artic.edu/api/v1",
  aicIiif: "https://www.artic.edu/iiif/2",
  metObj: "https://collectionapi.metmuseum.org/public/collection/v1/objects",
  metSearch: "https://collectionapi.metmuseum.org/public/collection/v1.1/search",
  cmaBase: "https://openaccess-api.clevelandart.org/api/artworks",
  rijksSearch: "https://data.rijksmuseum.nl/search/collection",
  europeanaKey: "", 
  smithsonianKey: "", 

  eras: [
    { id: "all", label: "All Eras", q: ["Leonardo da Vinci", "Monet", "Van Gogh", "Rembrandt", "Vermeer", "Hokusai"] },
    { id: "renaissance", label: "Renaissance", q: ["Leonardo da Vinci", "Raphael", "Botticelli"] },
    { id: "impressionism", label: "Impressionism", q: ["Monet", "Renoir", "Degas"] },
    { id: "dutch", label: "Dutch Golden Age", q: ["Rembrandt", "Vermeer"] },
    { id: "ukiyoe", label: "Ukiyo-e", q: ["Hokusai", "Hiroshige"] }
  ],

  tours: [
    {
      id: "impressionist-light",
      label: "Impressionist Light",
      intro: "Follow painters who turned shifting light and color into their subject.",
      era: "impressionism",
      queries: ["Monet", "Renoir", "Degas", "Berthe Morisot", "Camille Pissarro"]
    },
    {
      id: "renaissance-ideas",
      label: "Renaissance Ideas",
      intro: "Explore the artists, symbols, and new ways of seeing from the Renaissance.",
      era: "renaissance",
      queries: ["Leonardo da Vinci", "Raphael", "Botticelli", "Titian", "Sandro Botticelli"]
    },
    {
      id: "japanese-prints",
      label: "Japanese Prints",
      intro: "Discover the bold compositions and everyday scenes of Japanese printmaking.",
      era: "ukiyoe",
      queries: ["Hokusai", "Hiroshige", "Kitagawa Utamaro", "Katsushika Hokusai"]
    }
  ],

  dailyQueries: ["Claude Monet", "Vincent van Gogh", "Rembrandt", "Katsushika Hokusai", "Mary Cassatt", "Johannes Vermeer", "Georgia O'Keeffe"],

  fallback: [{
    id: "aic:27992",
    title: "A Sunday on La Grande Jatte",
    artist: "Georges Seurat",
    date: "1884–1886",
    museum: "Art Institute of Chicago",
    imageUrl: "https://www.artic.edu/iiif/2/2d484387-2509-5e8e-2c43-22f9981972eb/full/1686,/0/default.jpg",
    sourceUrl: "https://www.artic.edu/artworks/27992"
  }]
};