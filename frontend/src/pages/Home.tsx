import { useRef } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import HeroCarousel from "@/components/HeroCarousel";
import ProductCard from "@/components/ProductCard";
import { categories, leninSubcategories } from "@/data/products";
import { useQuery } from "@tanstack/react-query";
import { getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { useQuery as useQueryRQ } from "@tanstack/react-query";
import { apiBase } from "@/lib/auth";

const Home = () => {
  const { data } = useQuery<Product[]>({ queryKey: ["products"], queryFn: getProducts });
  const bestsellersScrollRef = useRef<HTMLDivElement>(null);
  const { data: banners = [] } = useQueryRQ<string[]>({
    queryKey: ["banners"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/banners`);
      return res.json();
    },
  });
  const { data: bestsellers = [] } = useQueryRQ<Product[]>({
    queryKey: ["bestsellers"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/bestsellers`, { headers: {} });
      return res.json();
    },
  });
  const { data: featured = [] } = useQueryRQ<Product[]>({
    queryKey: ["featured"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/featured`, { headers: {} });
      return res.json();
    },
  });
  return (
    <div className="min-h-screen bg-background">
      <HeroCarousel />

      {/* Categories Tiles */}
      <CategoryTilesSection />

      {/* Featured Products */}
      {featured.length > 0 && (
        <section className="py-6 md:py-16">
          <div className="container px-4">
            <div className="flex items-center justify-between mb-4 md:mb-8">
              <h2 className="font-serif text-2xl md:text-4xl font-bold">
                Featured Collection
              </h2>
              <Link to="/products">
                <Button variant="outline" size="sm" className="md:size-default">View All</Button>
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
              {featured.filter(p => p && p.id).slice(0, 5).map((product, i) => (
                <div key={product.id} className={i === 4 ? "hidden md:block" : ""}>
                  <ProductCard product={product} compact />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {banners.length > 0 && (
        <section className="py-6 md:py-12 w-full" style={{ marginLeft: 'calc(-50vw + 50%)', marginRight: 'calc(-50vw + 50%)', width: '100vw' }}>
          <div className="w-full aspect-[16/5] min-h-[140px] md:min-h-[200px] overflow-hidden flex items-center justify-center bg-background">
            <img 
              src={banners[0]} 
              alt="Banner" 
              className="w-full h-full md:object-cover md:object-center object-contain object-center" 
            />
          </div>
        </section>
      )}

      {bestsellers.length > 0 && (
        <section className="py-6 md:py-16">
          <div className="container px-4">
            <div className="flex items-center justify-between mb-4 md:mb-8">
              <h2 className="font-serif text-2xl md:text-4xl font-bold">Bestsellers</h2>
              <Link to="/products?category=bestsellers">
                <Button variant="outline" size="sm" className="md:size-default">View All</Button>
              </Link>
            </div>
            {(() => {
              const display = bestsellers.filter((p) => p && p.id).slice(0, 8);
              return (
                <>
                  {/* Mobile: horizontal slider like category tiles */}
                  <div className="md:hidden relative">
                    <div
                      className="overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory scrollbar-hide flex gap-3 pl-4 pr-4"
                      ref={bestsellersScrollRef}
                    >
                      {display.map((product) => (
                        <div key={product.id} className="snap-start shrink-0 w-[calc(50%-6px)] min-w-[140px]">
                          <ProductCard product={product} compact />
                        </div>
                      ))}
                    </div>
                    {display.length > 1 && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 z-10 h-9 w-9 rounded-full bg-background/90 shadow-md border"
                          onClick={() => bestsellersScrollRef.current?.scrollBy({ left: -bestsellersScrollRef.current.clientWidth, behavior: "smooth" })}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 z-10 h-9 w-9 rounded-full bg-background/90 shadow-md border"
                          onClick={() => bestsellersScrollRef.current?.scrollBy({ left: bestsellersScrollRef.current.clientWidth, behavior: "smooth" })}
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>

                  {/* Desktop/tablet: keep grid */}
                  <div className="hidden md:grid grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
                    {display.slice(0, 5).map((product) => (
                      <ProductCard key={product.id} product={product} compact />
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </section>
      )}

      {/* Editorial Section */}
      <section className="py-6 md:py-16 bg-primary text-primary-foreground">
        <div className="container px-4">
          <div className="max-w-3xl mx-auto text-center space-y-4 md:space-y-6">
            <h2 className="font-serif text-2xl md:text-4xl font-bold">
              Crafted with Tradition
            </h2>
            <p className="text-base md:text-lg opacity-90">
              Each saree in our collection is a masterpiece, handwoven by skilled artisans
              using time-honored techniques passed down through generations. Experience the
              perfect blend of heritage and contemporary elegance.
            </p>
            <Link to="/pages/about-us">
              <Button size="lg" variant="secondary" className="mt-2 md:mt-4">
                Learn Our Story
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;

function CategoryTilesSection() {
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const { data: tiles = [] } = useQueryRQ<{ category: string; image: string; position?: number }[]>({
    queryKey: ["category-tiles"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/category-tiles`);
      return res.json();
    },
  });
  if (!tiles.length) return null;
  const displayTiles = tiles.slice(0, 6);
  return (
    <section className="py-6 md:py-16 bg-background">
      <div className="container px-0 md:px-4">
        <h2 className="font-serif text-2xl md:text-4xl font-bold mb-4 md:mb-8 px-4 md:px-0">Shop by Category</h2>
        <div className="md:hidden relative">
          <div className="overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory scrollbar-hide flex gap-2 px-4" ref={categoryScrollRef}>
            {displayTiles.map((t) => (
              <Link key={t.category} to={`/products?category=${encodeURIComponent(t.category.toLowerCase())}`} className="group snap-start shrink-0">
                <div className="rounded-lg overflow-hidden border border-border/80 bg-card shadow-sm w-36 md:w-40 min-w-0">
                  <div className="aspect-[2/3] w-full bg-background">
                    <img
                      src={t.image || "/placeholder.svg"}
                      alt={t.category}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="p-2 min-w-0">
                    <div className="text-sm font-semibold truncate">{t.category}</div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {displayTiles.length > 2 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 z-10 h-9 w-9 rounded-full bg-background/90 shadow-md border"
                onClick={() => categoryScrollRef.current?.scrollBy({ left: -categoryScrollRef.current.clientWidth, behavior: "smooth" })}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 z-10 h-9 w-9 rounded-full bg-background/90 shadow-md border"
                onClick={() => categoryScrollRef.current?.scrollBy({ left: categoryScrollRef.current.clientWidth, behavior: "smooth" })}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
        <div className="hidden md:grid grid-cols-6 gap-4">
          {displayTiles.map((t) => (
            <Link key={t.category} to={`/products?category=${encodeURIComponent(t.category.toLowerCase())}`} className="group">
              <div className="rounded-lg overflow-hidden border bg-card min-w-0">
                <div className="aspect-[2/3] w-full bg-background">
                  <img
                    src={t.image || "/placeholder.svg"}
                    alt={t.category}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-2 min-w-0">
                  <div className="text-sm font-semibold truncate">{t.category}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
