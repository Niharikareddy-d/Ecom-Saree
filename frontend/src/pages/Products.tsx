import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Filter, X, SearchX, PackageSearch, Search } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { useQuery } from "@tanstack/react-query";
import { getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/SearchInput";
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
import { apiBase } from "@/lib/auth";
import { useIsMobile } from "@/hooks/use-mobile";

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
    <div className="space-y-8 min-w-0 overflow-hidden">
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
        <Accordion type="multiple" className="w-full min-w-0">
          {categoriesData.map((category) => {
            const subcategories = subsByCat[category] || [];
            const hasSubcategories = subcategories.length > 0;
            
            return (
              <AccordionItem key={category} value={category} className="border-none min-w-0 overflow-hidden">
                <div className="flex items-center gap-2 py-1 min-w-0">
                  <Checkbox
                    id={`cat-${category}`}
                    checked={selectedCategories.includes(category)}
                    onCheckedChange={(checked) => handleCategoryToggle(category, checked === true)}
                    className="shrink-0"
                  />
                  <label
                    htmlFor={`cat-${category}`}
                    className="text-base font-medium leading-snug flex-1 min-w-0 break-words cursor-pointer"
                    onClick={(e) => {
                      e.preventDefault();
                      handleCategoryToggle(category, !selectedCategories.includes(category));
                    }}
                  >
                    {category}
                  </label>
                  {hasSubcategories && (
                    <AccordionTrigger className="py-0 h-auto shrink-0 [&[data-state=open]>svg]:rotate-180" />
                  )}
                </div>
                {hasSubcategories && (
                  <AccordionContent className="pb-2 pt-0">
                    <div className="ml-6 space-y-2 mt-2 min-w-0 overflow-hidden">
                      {subcategories.map((subcategory) => (
                        <div key={subcategory} className="flex items-center gap-2 min-w-0">
                          <Checkbox
                            id={`sub-${category}-${subcategory}`}
                            checked={selectedSubcategories.includes(subcategory)}
                            onCheckedChange={(checked) => handleSubcategoryToggle(subcategory, checked === true)}
                            className="shrink-0"
                          />
                          <label
                            htmlFor={`sub-${category}-${subcategory}`}
                            className="text-base text-muted-foreground leading-snug flex-1 min-w-0 break-words cursor-pointer"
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
    // Reset to page 1 when user explicitly changes price range
    const params = new URLSearchParams(location.search);
    params.delete("page");
    navigate({ search: params.toString() ? `?${params.toString()}` : "" }, { replace: true });
  };

  const [sortBy, setSortBy] = useState<string>("new");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>("");

  const prevFilterKey = useRef<string | null>(null);
  const { data: categoriesData = [] } = useQuery<string[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/categories`);
      return res.json();
    },
  });
  
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-all"],
    queryFn: async () => {
      const cats = categoriesData || [];
      if (!cats.length) return {} as Record<string, string[]>;
      const entries = await Promise.all(cats.map(async (c) => {
        const res = await fetch(`${apiBase}/api/subcategories?category=${encodeURIComponent(c)}`);
        const arr = await res.json();
        return [c, arr] as const;
      }));
      return Object.fromEntries(entries);
    },
    enabled: (categoriesData || []).length > 0,
  });
  
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const PER_PAGE = isMobile ? 34 : 35;
  const query = useMemo(() => new URLSearchParams(location.search).get("query")?.toLowerCase() ?? "", [location.search]);
  const queryRaw = useMemo(() => new URLSearchParams(location.search).get("query") ?? "", [location.search]);
  const categoryParam = useMemo(() => new URLSearchParams(location.search).get("category"), [location.search]);

  useEffect(() => {
    setSearchTerm(queryRaw);
  }, [queryRaw]);
  const subParam = useMemo(() => new URLSearchParams(location.search).get("sub"), [location.search]);
  const pageParam = useMemo(() => new URLSearchParams(location.search).get("page"), [location.search]);

  // Reset to page 1 when user changes filters. Exclude priceRange from key - it gets
  // initialized when maxPrice loads, which would wrongly reset pagination (e.g. when returning from product page).
  useEffect(() => {
    const key = `${query}|${sortBy}|${selectedCategories.join(",")}|${selectedSubcategories.join(",")}`;
    if (prevFilterKey.current !== null && prevFilterKey.current !== key) {
      const params = new URLSearchParams(location.search);
      params.delete("page");
      navigate({ search: params.toString() ? `?${params.toString()}` : "" }, { replace: true });
    }
    prevFilterKey.current = key;
  }, [query, sortBy, selectedCategories, selectedSubcategories, location.search, navigate]);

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

  // Initialize filters from URL (supports multiple filterCategory params)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const filterCategoryParams = params.getAll("filterCategory");
    
    if (filterCategoryParams.length > 0 && categoriesData.length > 0) {
      const cats: string[] = [];
      const subs: string[] = [];
      for (const val of filterCategoryParams) {
        const v = val.trim();
        if (!v) continue;
        const catMatch = categoriesData.find((c) => c.toLowerCase().trim() === v.toLowerCase().trim());
        if (catMatch && !cats.includes(catMatch)) {
          cats.push(catMatch);
        } else {
          for (const [, arr] of Object.entries(subsByCat)) {
            if (!Array.isArray(arr)) continue;
            const subName = arr.find((s) => (s || "").toLowerCase().trim() === v.toLowerCase().trim());
            if (subName && !subs.includes(subName)) {
              subs.push(subName);
              break;
            }
          }
        }
      }
      if (cats.length > 0 || subs.length > 0) {
        setSelectedCategories(cats);
        setSelectedSubcategories(subs);
        return;
      }
    }
    
    // Otherwise, initialize from category param (for regular shop pages, not sale/bestsellers)
    if (!categoryParam || !categoriesData.length || selectedCategories.length > 0) return;
    const lower = categoryParam.toLowerCase();
    if (lower === "sale" || lower === "bestsellers") return;
    const match = categoriesData.find((c) => c.toLowerCase().trim() === lower.trim());
    if (match) setSelectedCategories([match]);
  }, [categoryParam, categoriesData, subsByCat, location.search]);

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
    
    // Update filterCategory params for filter selections (support multiple)
    params.delete("filterCategory");
    if (selectedCategories.length > 0 || selectedSubcategories.length > 0) {
      selectedCategories.forEach((c) => params.append("filterCategory", c));
      selectedSubcategories.forEach((s) => params.append("filterCategory", s));
    } else {
      if (!isSpecial) {
        params.delete("category");
      }
    }
    
    const newSearch = params.toString();
    const currentSearch = location.search.replace(/^\?/, "");
    if (newSearch !== currentSearch) {
      navigate({ search: newSearch ? `?${newSearch}` : "" }, { replace: true });
    }
  }, [selectedCategories, selectedSubcategories, categoryParam, location.search, navigate]);

  const products = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const name = (p: Product) => (p?.name ?? "").toString();
    const brand = (p: Product) => (p?.brand ?? "").toString();
    const category = (p: Product) => (p?.category ?? "").toString();
    const parentCategory = (p: Product) => (p as Product & { parentCategory?: string })?.parentCategory ?? "";
    const effectiveParent = (p: Product): string => {
      const pc = parentCategory(p);
      if (pc) return pc;
      const cat = category(p);
      for (const [par, subs] of Object.entries(subsByCat)) {
        if (Array.isArray(subs) && subs.some((s) => (s || "").toLowerCase() === cat.toLowerCase())) return par;
      }
      return cat;
    };
    const price = (p: Product) => Number(p?.price) ?? 0;
    
    // Get all filterCategory values from URL (for filter selections)
    const filterCategoryParams = new URLSearchParams(location.search).getAll("filterCategory");
    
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
        // For regular shop page, check if categoryParam matches product (parent or subcategory)
        if (categoryParam && !isSpecial) {
          if (subParam) {
            const subLc = subParam.toLowerCase();
            const catLc = category(p).toLowerCase();
            const effParent = effectiveParent(p);
            return catLc === subLc && effParent.toLowerCase().includes(categoryParam.toLowerCase());
          }
          return effectiveParent(p).toLowerCase().includes(categoryParam.toLowerCase());
        }
        return true;
      })();
      if (!matchesPageType) return false;
      
      // 3. Then apply category/subcategory filters (from URL params and selected filters)
      const matchesCategorySelection = (() => {
        const filtersToCheck: string[] = [];
        filterCategoryParams.forEach((v) => {
          if (v && !filtersToCheck.includes(v)) filtersToCheck.push(v);
        });
        selectedCategories.forEach(c => {
          if (!filtersToCheck.includes(c)) filtersToCheck.push(c);
        });
        selectedSubcategories.forEach(s => {
          if (!filtersToCheck.includes(s)) filtersToCheck.push(s);
        });
        if (filtersToCheck.length === 0) return true;
        
        // Product matches if its category or parent category matches ANY of the selected filters
        if (filtersToCheck.length > 0) {
          return filtersToCheck.some((filter) => {
            const filterLower = filter.toLowerCase();
            const productCatLower = category(p).toLowerCase();
            const effParentLower = effectiveParent(p).toLowerCase();
            return productCatLower.includes(filterLower) || productCatLower === filterLower
              || effParentLower.includes(filterLower) || effParentLower === filterLower;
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
    if (sortBy === "price-low") return [...filtered].sort((a, b) => price(a) - price(b));
    if (sortBy === "price-high") return [...filtered].sort((a, b) => price(b) - price(a));
    if (sortBy === "new") {
      const withCreated = filtered as (Product & { createdAt?: number })[];
      return [...withCreated].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    }
    return filtered;
  }, [data, query, categoryParam, subParam, selectedCategories, selectedSubcategories, priceRange, sortBy, location.search, subsByCat]);

  const totalProducts = products.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / PER_PAGE));
  const currentPage = Math.min(Math.max(1, parseInt(pageParam || "1", 10) || 1), totalPages);
  const paginatedProducts = products.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const setPage = (p: number) => {
    const params = new URLSearchParams(location.search);
    if (p <= 1) params.delete("page");
    else params.set("page", String(p));
    navigate({ search: params.toString() ? `?${params.toString()}` : "" });
  };

  useEffect(() => {
    if (currentPage > totalPages && totalPages >= 1) {
      const params = new URLSearchParams(location.search);
      params.delete("page");
      navigate({ search: params.toString() ? `?${params.toString()}` : "" });
    }
  }, [currentPage, totalPages, location.search, navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage]);

  return (
    <div className="container px-4 py-8">
      {/* Mobile: Header + Search + Sort stacked */}
      <div className="lg:hidden mb-6">
        <h1 className="font-serif text-3xl font-bold mb-4">Shop Sarees</h1>
        <div className="flex gap-2 w-full mb-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground z-10 pointer-events-none" />
            <SearchInput
              type="text"
              value={searchTerm}
              onChange={(e) => {
                const v = e.target.value;
                setSearchTerm(v);
                if (!v.trim() && query) {
                  const params = new URLSearchParams(location.search);
                  params.delete("query");
                  navigate({ search: params.toString() ? `?${params.toString()}` : "" });
                }
              }}
              onClear={() => {
                setSearchTerm("");
                const params = new URLSearchParams(location.search);
                params.delete("query");
                navigate({ search: params.toString() ? `?${params.toString()}` : "" });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const params = new URLSearchParams(location.search);
                  if (searchTerm.trim()) params.set("query", searchTerm.trim());
                  else params.delete("query");
                  navigate({ search: params.toString() ? `?${params.toString()}` : "" });
                }
              }}
              placeholder="Search..."
              className="pl-9 h-9"
            />
          </div>
          <Button
            type="button"
            size="sm"
            className="h-9 shrink-0 px-4"
            onClick={() => {
              const params = new URLSearchParams(location.search);
              if (searchTerm.trim()) params.set("query", searchTerm.trim());
              else params.delete("query");
              navigate({ search: params.toString() ? `?${params.toString()}` : "" });
            }}
          >
            Search
          </Button>
        </div>
        <div className="flex items-center gap-2 w-full">
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="flex-1">
              <SelectValue placeholder="Sort By" />
            </SelectTrigger>
            <SelectContent>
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
            <SheetContent className="bg-background/80 backdrop-blur-md overflow-y-auto overflow-x-hidden">
              <SheetHeader>
                <SheetTitle className="text-xl">Filter Products</SheetTitle>
              </SheetHeader>
              <div className="mt-8 min-w-0 overflow-hidden">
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

      {/* Grid layout - Filters | (Header + Products). On mobile: 1 col, aside hidden; on lg: 2 cols side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-x-0 gap-y-4 lg:gap-x-8 lg:gap-y-4 lg:items-start">
        {/* Column 1: Filters sidebar - hidden on mobile (use Sheet Filters button) */}
        <aside className="hidden lg:block min-w-0 overflow-hidden">
          <div className="rounded-lg border bg-card p-4 sticky top-24 min-w-0 overflow-hidden">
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
        {/* Column 2: Header + Products - aligned with Filters (desktop only; mobile uses header above) */}
        <div className="min-w-0 space-y-6">
          <div className="hidden lg:flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="font-serif text-3xl md:text-4xl font-bold">Shop Sarees</h1>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Sort By" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New Arrivals</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>
          </div>

      {(selectedCategories.length > 0 || selectedSubcategories.length > 0) && (
        <div className="flex flex-wrap gap-2 mb-6 min-w-0 overflow-hidden">
          {selectedCategories.map((category) => (
            <Button
              key={`cat-${category}`}
              variant="secondary"
              size="sm"
              className="max-w-full min-w-0 text-left overflow-hidden flex items-center"
              onClick={() =>
                setSelectedCategories(selectedCategories.filter((c) => c !== category))
              }
            >
              <span className="truncate-ellipsis flex-1 min-w-0">{category}</span>
              <X className="h-3 w-3 ml-2 shrink-0" />
            </Button>
          ))}
          {selectedSubcategories.map((subcategory) => (
            <Button
              key={`sub-${subcategory}`}
              variant="secondary"
              size="sm"
              className="max-w-full min-w-0 text-left overflow-hidden flex items-center"
              onClick={() =>
                setSelectedSubcategories(selectedSubcategories.filter((s) => s !== subcategory))
              }
            >
              <span className="truncate-ellipsis flex-1 min-w-0">{subcategory}</span>
              <X className="h-3 w-3 ml-2 shrink-0" />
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

      {totalProducts === 0 ? (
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
                  setSearchTerm("");
                  navigate({ search: "" });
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
                setSearchTerm("");
                navigate("/products");
                setSelectedCategories([]);
                setSelectedSubcategories([]);
                setPriceRange([0, maxPrice]);
              }}
            >
              View All Products
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-4 -mx-2 sm:mx-0 px-2 sm:px-0">
            {paginatedProducts.map((product) => (
              <ProductCard key={product.id} product={product} compact returnTo={`/products${location.search ? location.search : ""}`} />
            ))}
          </div>
          {totalPages > 1 && (
            <nav className="mt-8 flex flex-wrap items-center justify-center gap-1" aria-label="Pagination">
              <Button
                variant="ghost"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
                className="text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                Previous
              </Button>
              <div className="flex items-center gap-0.5 mx-1">
                {(() => {
                  const pages: (number | "ellipsis")[] = [];
                  if (totalPages <= 7) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    if (currentPage > 3) pages.push("ellipsis");
                    const start = Math.max(2, currentPage - 1);
                    const end = Math.min(totalPages - 1, currentPage + 1);
                    for (let i = start; i <= end; i++) pages.push(i);
                    if (currentPage < totalPages - 2) pages.push("ellipsis");
                    pages.push(totalPages);
                  }
                  return pages.map((p, i) =>
                    p === "ellipsis" ? (
                      <span key={`e-${i}`} className="px-2 py-1 text-muted-foreground">...</span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        className={`min-w-[32px] h-8 px-2 rounded text-sm font-medium transition-colors ${
                          p === currentPage
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {p}
                      </button>
                    )
                  );
                })()}
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(currentPage + 1)}
                className="text-muted-foreground hover:text-foreground disabled:opacity-50"
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
        </div>
      </div>
    </div>
  );
};

export default Products;
