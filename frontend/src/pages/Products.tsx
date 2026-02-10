import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Filter, X, ChevronDown, SearchX, PackageSearch, Search } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { useQuery } from "@tanstack/react-query";
import { getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { getApiUrl } from "@/lib/auth";

function FiltersPanel({
  priceRange,
  setPriceRange,
  maxPrice,
  selectedCategories,
  setSelectedCategories,
  selectedSubcategories,
  setSelectedSubcategories,
  categoriesData,
  subsByCat,
}: {
  priceRange: [number, number];
  setPriceRange: (v: [number, number]) => void;
  maxPrice: number;
  selectedCategories: string[];
  setSelectedCategories: (v: string[]) => void;
  selectedSubcategories: string[];
  setSelectedSubcategories: (v: string[]) => void;
  categoriesData: string[];
  subsByCat: Record<string, string[]>;
}) {
  const handleCategoryToggle = (category: string, checked: boolean) => {
    if (checked) {
      setSelectedCategories([...selectedCategories, category]);
    } else {
      setSelectedCategories(selectedCategories.filter((c) => c !== category));
      // Also remove subcategories of this category
      const subsToRemove = subsByCat[category] || [];
      setSelectedSubcategories(selectedSubcategories.filter((s) => !subsToRemove.includes(s)));
    }
  };

  const handleSubcategoryToggle = (subcategory: string, checked: boolean) => {
    if (checked) {
      setSelectedSubcategories([...selectedSubcategories, subcategory]);
    } else {
      setSelectedSubcategories(selectedSubcategories.filter((s) => s !== subcategory));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-base font-semibold mb-4">Price Range</h3>
        <Slider
          value={priceRange}
          onValueChange={(v) => setPriceRange([v[0] ?? 0, v[1] ?? maxPrice])}
          min={0}
          max={maxPrice}
          step={Math.max(100, Math.floor(maxPrice / 100))}
          className="mb-4"
        />
        <div className="flex justify-between text-base text-muted-foreground">
          <span>₹{priceRange[0].toLocaleString()}</span>
          <span>₹{priceRange[1].toLocaleString()}</span>
        </div>
      </div>
      <div>
        <h3 className="text-base font-semibold mb-4">Category</h3>
        <Accordion type="multiple" className="w-full">
          {categoriesData.map((category) => {
            const subcategories = subsByCat[category] || [];
            const hasSubcategories = subcategories.length > 0;
            
            return (
              <AccordionItem key={category} value={category} className="border-none">
                <div className="flex items-center space-x-2 py-1">
                  <Checkbox
                    id={`cat-${category}`}
                    checked={selectedCategories.includes(category)}
                    onCheckedChange={(checked) => handleCategoryToggle(category, checked === true)}
                  />
                  <label
                    htmlFor={`cat-${category}`}
                    className="text-base font-medium leading-none flex-1 cursor-pointer"
                    onClick={(e) => {
                      e.preventDefault();
                      handleCategoryToggle(category, !selectedCategories.includes(category));
                    }}
                  >
                    {category}
                  </label>
                  {hasSubcategories && (
                    <AccordionTrigger className="py-0 h-auto [&[data-state=open]>svg]:rotate-180">
                      <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200" />
                    </AccordionTrigger>
                  )}
                </div>
                {hasSubcategories && (
                  <AccordionContent className="pb-2 pt-0">
                    <div className="ml-6 space-y-2 mt-2">
                      {subcategories.map((subcategory) => (
                        <div key={subcategory} className="flex items-center space-x-2">
                          <Checkbox
                            id={`sub-${category}-${subcategory}`}
                            checked={selectedSubcategories.includes(subcategory)}
                            onCheckedChange={(checked) => handleSubcategoryToggle(subcategory, checked === true)}
                          />
                          <label
                            htmlFor={`sub-${category}-${subcategory}`}
                            className="text-base text-muted-foreground leading-none cursor-pointer"
                            onClick={(e) => {
                              e.preventDefault();
                              handleSubcategoryToggle(subcategory, !selectedSubcategories.includes(subcategory));
                            }}
                          >
                            {subcategory}
                          </label>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                )}
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </div>
  );
}

const Products = () => {
  const { data } = useQuery<Product[]>({ queryKey: ["products"], queryFn: getProducts });
  const maxPrice = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const prices = list.map((p) => Number(p?.price) ?? 0).filter((n) => n > 0);
    return prices.length ? Math.max(...prices) : 10000;
  }, [data]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  useEffect(() => {
    setPriceRange([0, maxPrice]);
  }, [maxPrice]);
  const setPriceRangeClamped = (v: [number, number]) => {
    const [min, max] = v;
    setPriceRange([
      Math.max(0, Math.min(min, maxPrice)),
      Math.max(0, Math.min(max, maxPrice))
    ]);
  };

  const [sortBy, setSortBy] = useState<string>("popularity");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
<<<<<<< HEAD
  const [sortBy, setSortBy] = useState("popularity");
  
  const { data, isLoading, error } = useQuery<Product[]>({ 
    queryKey: ["products"], 
    queryFn: getProducts,
    retry: 2,
  });
=======
  const [searchTerm, setSearchTerm] = useState<string>("");
  const isFirstFilterMount = useRef(true);
  useEffect(() => {
    if (isFirstFilterMount.current) {
      isFirstFilterMount.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [selectedCategories, selectedSubcategories]);
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
  const { data: categoriesData = [] } = useQuery<string[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(getApiUrl("/api/categories"));
      return res.json();
    },
  });
  
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-all"],
    queryFn: async () => {
      const cats = categoriesData || [];
      if (!cats.length) return {} as Record<string, string[]>;
      const entries = await Promise.all(cats.map(async (c) => {
        const res = await fetch(getApiUrl(`/api/subcategories?category=${encodeURIComponent(c)}`));
        const arr = await res.json();
        return [c, arr] as const;
      }));
      return Object.fromEntries(entries);
    },
    enabled: (categoriesData || []).length > 0,
  });
  
  const location = useLocation();
  const navigate = useNavigate();
  const query = useMemo(() => new URLSearchParams(location.search).get("query")?.toLowerCase() ?? "", [location.search]);
  const categoryParam = useMemo(() => new URLSearchParams(location.search).get("category"), [location.search]);
  const subParam = useMemo(() => new URLSearchParams(location.search).get("sub"), [location.search]);
  
  // Check if we're on sale/bestsellers page (these should be preserved)
  const isSalePage = categoryParam?.toLowerCase() === "sale";
  const isBestsellersPage = categoryParam?.toLowerCase() === "bestsellers";
  const isSpecialPage = isSalePage || isBestsellersPage;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryParam, subParam]);

  // When page type changes (sale <-> bestsellers), preserve filters in URL if they exist
  useEffect(() => {
    const currentPageType = categoryParam?.toLowerCase();
    const isSale = currentPageType === "sale";
    const isBestsellers = currentPageType === "bestsellers";
    
    if ((isSale || isBestsellers) && (selectedCategories.length > 0 || selectedSubcategories.length > 0)) {
      const params = new URLSearchParams(location.search);
      // Ensure page type is set
      if (isSale) {
        params.set("category", "sale");
      } else if (isBestsellers) {
        params.set("category", "bestsellers");
      }
      // Ensure filterCategory is set if filters exist
      const firstCat = selectedCategories[0];
      const firstSub = selectedSubcategories[0];
      if (firstCat && !params.get("filterCategory")) {
        params.set("filterCategory", firstCat);
      } else if (firstSub && !params.get("filterCategory")) {
        params.set("filterCategory", firstSub);
      }
      const newSearch = params.toString();
      const currentSearch = location.search.replace(/^\?/, "");
      if (newSearch !== currentSearch) {
        navigate({ search: newSearch ? `?${newSearch}` : "" }, { replace: true });
      }
    }
  }, [categoryParam, selectedCategories, selectedSubcategories, location.search, navigate]);

  // Initialize filters from URL
  useEffect(() => {
    const filterCategoryParam = new URLSearchParams(location.search).get("filterCategory");
    
    // If filterCategory param exists, use it (for sale/bestsellers pages with filters)
    if (filterCategoryParam && categoriesData.length > 0) {
      const match = categoriesData.find((c) => c.toLowerCase().trim() === filterCategoryParam.toLowerCase().trim());
      if (match && !selectedCategories.includes(match)) {
        setSelectedCategories([match]);
        return;
      }
    }
    
    // Otherwise, initialize from category param (for regular shop pages, not sale/bestsellers)
    if (!categoryParam || !categoriesData.length || selectedCategories.length > 0) return;
    const lower = categoryParam.toLowerCase();
    if (lower === "sale" || lower === "bestsellers") return;
    const match = categoriesData.find((c) => c.toLowerCase().trim() === lower.trim());
    if (match) setSelectedCategories([match]);
  }, [categoryParam, categoriesData, location.search]);

  // Update URL when filters change or page type changes - preserve sale/bestsellers page type
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const currentPageType = categoryParam?.toLowerCase();
    const isSale = currentPageType === "sale";
    const isBestsellers = currentPageType === "bestsellers";
    const isSpecial = isSale || isBestsellers;
    
    // Preserve sale/bestsellers page type
    if (isSale) {
      params.set("category", "sale");
    } else if (isBestsellers) {
      params.set("category", "bestsellers");
    }
    
    // Update filterCategory param for filter selections (not page type)
    const firstCat = selectedCategories[0];
    const firstSub = selectedSubcategories[0];
    if (firstCat) {
      params.set("filterCategory", firstCat);
    } else if (firstSub) {
      params.set("filterCategory", firstSub);
    } else {
      // Only delete filterCategory if we're not on a special page
      // On special pages, keep the page type but remove filterCategory
      if (!isSpecial) {
        params.delete("category");
      }
      params.delete("filterCategory");
    }
    
    const newSearch = params.toString();
    const currentSearch = location.search.replace(/^\?/, "");
    if (newSearch !== currentSearch) {
      navigate({ search: newSearch ? `?${newSearch}` : "" }, { replace: true });
    }
  }, [selectedCategories, selectedSubcategories, categoryParam, location.search, navigate]);

  const products = useMemo(() => {
<<<<<<< HEAD
    let list = (data || []).filter((p) => {
      const matchesQuery = query ? (p.name.toLowerCase().includes(query) || (p.brand && p.brand.toLowerCase().includes(query)) || p.category.toLowerCase().includes(query)) : true;
      const matchesCategoryParam = (() => {
        if (subParam) return p.category.toLowerCase().includes(subParam.toLowerCase());
        if (categoryParam) {
          // Special handling for "sale" category - filter by isSale flag
          if (categoryParam.toLowerCase() === "sale") {
            return p.isSale === true;
          }
          // Special handling for "bestsellers" category - filter by isBestseller flag
          if (categoryParam.toLowerCase() === "bestsellers") {
            return p.isBestseller === true;
          }
          return p.category.toLowerCase().includes(categoryParam.toLowerCase());
=======
    const list = Array.isArray(data) ? data : [];
    const name = (p: Product) => (p?.name ?? "").toString();
    const brand = (p: Product) => (p?.brand ?? "").toString();
    const category = (p: Product) => (p?.category ?? "").toString();
    const price = (p: Product) => Number(p?.price) ?? 0;
    
    // Get filterCategory from URL (for filter selections, separate from page type)
    const filterCategoryParam = new URLSearchParams(location.search).get("filterCategory");
    
    // Determine page type directly from categoryParam (more reliable than computed values)
    const pageType = categoryParam?.toLowerCase();
    const isSale = pageType === "sale";
    const isBestsellers = pageType === "bestsellers";
    const isSpecial = isSale || isBestsellers;
    
    const filtered = list.filter((p) => {
      if (!p || (p.id == null && !p.name)) return false;
      
      // 1. First check query match
      const matchesQuery = query
        ? (name(p).toLowerCase().includes(query) || brand(p).toLowerCase().includes(query) || category(p).toLowerCase().includes(query))
        : true;
      if (!matchesQuery) return false;
      
      // 2. Then check page type (sale/bestsellers) - this should ALWAYS be checked first
      const matchesPageType = (() => {
        if (isSale) return p.isSale === true;
        if (isBestsellers) return p.isBestseller === true;
        // For regular shop page, check if categoryParam matches product category
        if (categoryParam && !isSpecial) {
          if (subParam) return category(p).toLowerCase().includes(subParam.toLowerCase());
          return category(p).toLowerCase().includes(categoryParam.toLowerCase());
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
        }
        return true;
      })();
      if (!matchesPageType) return false;
      
      // 3. Then apply category/subcategory filters (from filterCategory param or selected filters)
      const matchesCategorySelection = (() => {
        // If no filters selected, show all
        if (!filterCategoryParam && selectedCategories.length === 0 && selectedSubcategories.length === 0) {
          return true;
        }
        
        // Build list of filters to check (from URL param and selected filters)
        const filtersToCheck: string[] = [];
        if (filterCategoryParam) {
          filtersToCheck.push(filterCategoryParam);
        }
        selectedCategories.forEach(c => {
          if (!filtersToCheck.includes(c)) filtersToCheck.push(c);
        });
        selectedSubcategories.forEach(s => {
          if (!filtersToCheck.includes(s)) filtersToCheck.push(s);
        });
        
        // Product matches if its category matches ANY of the selected filters
        if (filtersToCheck.length > 0) {
          return filtersToCheck.some((filter) => {
            const filterLower = filter.toLowerCase();
            const productCatLower = category(p).toLowerCase();
            // Check if product category includes filter (for categories) or exactly matches (for subcategories)
            return productCatLower.includes(filterLower) || productCatLower === filterLower;
          });
        }
        
        return true;
      })();
      if (!matchesCategorySelection) return false;
      
      // 4. Finally check price range
      const prodPrice = price(p);
      const matchesPrice = prodPrice >= priceRange[0] && prodPrice <= priceRange[1];
      return matchesPrice;
    });
<<<<<<< HEAD
    
    // Apply sorting
    switch (sortBy) {
      case "price-low":
        list = [...list].sort((a, b) => (a.price || 0) - (b.price || 0));
        break;
      case "price-high":
        list = [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
        break;
      case "new":
        list = [...list].sort((a, b) => {
          const aDate = a.createdAt || a.id || 0;
          const bDate = b.createdAt || b.id || 0;
          return Number(bDate) - Number(aDate);
        });
        break;
      case "popularity":
      default:
        // Keep original order or sort by bestseller/sale flags
        list = [...list].sort((a, b) => {
          if (a.isBestseller && !b.isBestseller) return -1;
          if (!a.isBestseller && b.isBestseller) return 1;
          if (a.isSale && !b.isSale) return -1;
          if (!a.isSale && b.isSale) return 1;
          return 0;
        });
        break;
    }
    
    return list;
  }, [data, query, categoryParam, subParam, selectedCategories, selectedSubcategories, priceRange, sortBy]);

  return (
    <div className="container px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-serif text-3xl md:text-4xl font-bold">Shop Sarees</h1>
        <div className="flex items-center gap-4">
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="popularity">Popularity</SelectItem>
              <SelectItem value="new">New Arrivals</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
            </SelectContent>
          </Select>
          <div className="lg:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline">
                  <Filter className="h-4 w-4 mr-2" />
                  Filters
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Filter Products</SheetTitle>
                </SheetHeader>
                <div className="mt-8">
                  <FiltersPanel
                    priceRange={priceRange}
                    setPriceRange={setPriceRange}
                    selectedCategories={selectedCategories}
                    setSelectedCategories={setSelectedCategories}
                    selectedSubcategories={selectedSubcategories}
                    setSelectedSubcategories={setSelectedSubcategories}
                    categoriesData={categoriesData}
                    subsByCat={subsByCat}
                  />
                </div>
              </SheetContent>
            </Sheet>
=======
    if (sortBy === "price-low") return [...filtered].sort((a, b) => price(a) - price(b));
    if (sortBy === "price-high") return [...filtered].sort((a, b) => price(b) - price(a));
    if (sortBy === "new") {
      const withCreated = filtered as (Product & { createdAt?: number })[];
      return [...withCreated].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    }
    return filtered;
  }, [data, query, categoryParam, subParam, selectedCategories, selectedSubcategories, priceRange, sortBy, location.search]);

  return (
    <div className="container px-0 md:px-4 py-8">
      <div className="mb-6 px-4 md:px-0">
        <h1 className="font-serif text-3xl md:text-4xl font-bold mb-4">Shop Sarees</h1>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Mobile: Search on top */}
          <div className="lg:hidden w-full">
            {/* Search input - full width on top */}
            <div className="relative w-full mb-2">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const params = new URLSearchParams(location.search);
                    if (searchTerm.trim()) {
                      params.set("query", searchTerm.trim());
                    } else {
                      params.delete("query");
                    }
                    navigate({ search: params.toString() ? `?${params.toString()}` : "" });
                  }
                }}
                placeholder="Search..."
                className="pl-9 h-9"
              />
            </div>
            {/* Popularity and Filters in one line */}
            <div className="flex items-center gap-2 w-full">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Sort By" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="popularity">Popularity</SelectItem>
                  <SelectItem value="new">New Arrivals</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="h-9 whitespace-nowrap">
                    <Filter className="h-4 w-4 mr-2" />
                    Filters
                  </Button>
                </SheetTrigger>
                <SheetContent className="bg-background/80 backdrop-blur-md">
                  <SheetHeader>
                    <SheetTitle className="text-xl">Filter Products</SheetTitle>
                  </SheetHeader>
                  <div className="mt-8">
                    <FiltersPanel
                      priceRange={priceRange}
                      setPriceRange={setPriceRangeClamped}
                      maxPrice={maxPrice}
                      selectedCategories={selectedCategories}
                      setSelectedCategories={setSelectedCategories}
                      selectedSubcategories={selectedSubcategories}
                      setSelectedSubcategories={setSelectedSubcategories}
                      categoriesData={categoriesData}
                      subsByCat={subsByCat}
                    />
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
          {/* Desktop: Sort dropdown on top right */}
          <div className="hidden lg:flex items-center gap-4">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Sort By" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="popularity">Popularity</SelectItem>
                <SelectItem value="new">New Arrivals</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8">
        <aside className="hidden lg:block">
          <div className="rounded-lg border bg-card p-4 sticky top-24 self-start">
            <h2 className="text-sm font-semibold mb-4">Filters</h2>
            <FiltersPanel
              priceRange={priceRange}
              setPriceRange={setPriceRangeClamped}
              maxPrice={maxPrice}
              selectedCategories={selectedCategories}
              setSelectedCategories={setSelectedCategories}
              selectedSubcategories={selectedSubcategories}
              setSelectedSubcategories={setSelectedSubcategories}
              categoriesData={categoriesData}
              subsByCat={subsByCat}
            />
          </div>
        </aside>
        <div className="min-w-0 px-4 md:px-0">

      {(selectedCategories.length > 0 || selectedSubcategories.length > 0) && (
        <div className="flex flex-wrap gap-2 mb-6">
          {selectedCategories.map((category) => (
            <Button
              key={`cat-${category}`}
              variant="secondary"
              size="sm"
              onClick={() =>
                setSelectedCategories(selectedCategories.filter((c) => c !== category))
              }
            >
              {category}
              <X className="h-3 w-3 ml-2" />
            </Button>
          ))}
          {selectedSubcategories.map((subcategory) => (
            <Button
              key={`sub-${subcategory}`}
              variant="secondary"
              size="sm"
              onClick={() =>
                setSelectedSubcategories(selectedSubcategories.filter((s) => s !== subcategory))
              }
            >
              {subcategory}
              <X className="h-3 w-3 ml-2" />
            </Button>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedCategories([]);
              setSelectedSubcategories([]);
            }}
          >
            Clear all
          </Button>
        </div>
      )}

      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="relative mb-6">
            <PackageSearch className="h-24 w-24 text-muted-foreground/40 mx-auto" />
            <SearchX className="h-12 w-12 text-muted-foreground absolute -bottom-2 -right-2" />
          </div>
          <h2 className="text-2xl md:text-3xl font-serif font-bold mb-3 text-foreground">
            Oops! No Products Found
          </h2>
          <p className="text-muted-foreground text-base md:text-lg max-w-md mb-6">
            {query ? (
              <>
                We couldn't find any products matching <span className="font-semibold text-foreground">"{query}"</span>. 
                Try adjusting your search or filters to discover our beautiful collection.
              </>
            ) : (
              <>
                No products match your current filters. Try adjusting the price range or selecting different categories.
              </>
            )}
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            {query && (
              <Button
                variant="outline"
                onClick={() => {
                  navigate({ search: "" });
                  const searchInput = document.querySelector('input[type="search"]') as HTMLInputElement;
                  if (searchInput) searchInput.value = "";
                }}
              >
                Clear Search
              </Button>
            )}
            {(selectedCategories.length > 0 || selectedSubcategories.length > 0) && (
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedCategories([]);
                  setSelectedSubcategories([]);
                }}
              >
                Clear Filters
              </Button>
            )}
            <Button
              onClick={() => {
                navigate("/products");
                setSelectedCategories([]);
                setSelectedSubcategories([]);
                setPriceRange([0, maxPrice]);
                const searchInput = document.querySelector('input[type="search"]') as HTMLInputElement;
                if (searchInput) searchInput.value = "";
              }}
            >
              View All Products
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-4 -mx-2 sm:mx-0 px-2 sm:px-0">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} compact />
          ))}
        </div>
      )}
<<<<<<< HEAD

      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading products...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <p className="text-destructive text-lg font-semibold mb-2">Failed to load products</p>
            <p className="text-muted-foreground">Please try refreshing the page.</p>
          </div>
        </div>
      )}

      {!isLoading && !error && products.length === 0 && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <p className="text-lg font-semibold mb-2">No products found</p>
            <p className="text-muted-foreground">
              {selectedCategories.length > 0 || selectedSubcategories.length > 0 || priceRange[0] > 0 || priceRange[1] < 30000
                ? "Try adjusting your filters to see more products."
                : "No products are available at the moment."}
            </p>
          </div>
        </div>
      )}

      {!isLoading && !error && products.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} compact />
          ))}
        </div>
      )}
=======
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14
        </div>
      </div>
    </div>
  );
};

export default Products;
