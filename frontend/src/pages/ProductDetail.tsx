import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Heart, Share2, ShoppingCart, Star, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getProduct, getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProductCard from "@/components/ProductCard";
import { addToCart } from "@/lib/cart";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/sonner";

const ProductDetail = () => {
  const { id: rawId } = useParams();
  // Decode the ID from URL (React Router should handle this, but we'll ensure it's decoded)
  const id = rawId ? decodeURIComponent(rawId) : undefined;
  
  const { data: product, isLoading } = useQuery<Product | undefined>({
    queryKey: ["product", id],
    queryFn: async () => {
      if (!id) return undefined;
      try {
        // Try with the ID as-is first
        return await getProduct(id);
      } catch (error) {
        // If it's a 404 or other error, return undefined instead of throwing
        // This allows us to show "Product not found" instead of an error state
        return undefined;
      }
    },
    enabled: !!id, // Only run the query when id exists
  });
  const { data: all } = useQuery<Product[]>({ queryKey: ["products"], queryFn: getProducts });
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [wish, setWish] = useState(false);
  const relatedScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
  }, [id, product]);

  useEffect(() => {
    if (product && product.images && Array.isArray(product.images)) {
      const len = product.images.filter((u) => typeof u === "string" && u && !u.startsWith("blob:")).length;
      setSelectedImage((i) => (i >= len ? 0 : i));
    }
  }, [product]);

  useEffect(() => {
    const handler = () => {
      if (product && product.id) {
        setWish(isWishlisted(String(product.id)));
      } else {
        setWish(false);
      }
    };
    window.addEventListener("wishlist:update", handler as EventListener);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
    };
  }, [product]);

  if (isLoading) {
    return (
      <div className="container px-4 py-16">
        <div className="grid md:grid-cols-[88px_minmax(0,520px)_1fr] gap-4 mb-16">
          <div className="hidden md:flex md:flex-col gap-1">
            {[...Array(4)].map((_, index) => (
              <Skeleton key={index} className="w-full aspect-square rounded-md" />
            ))}
          </div>
          <div>
            <Skeleton className="mb-4 aspect-square max-w-[520px] rounded-lg" />
            <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
              {[...Array(4)].map((_, index) => (
                <Skeleton key={index} className="flex-shrink-0 w-16 h-16 rounded-md" />
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div>
              <Skeleton className="h-10 w-3/4 mb-2" />
              <Skeleton className="h-5 w-1/2" />
            </div>
            <div className="flex items-center gap-4">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-8 w-40" />
            <div className="space-y-4">
              <Skeleton className="h-6 w-48" />
              <div className="flex gap-2 max-w-sm">
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 w-20" />
              </div>
            </div>
            <div className="flex gap-3">
              <Skeleton className="h-12 flex-1" />
              <Skeleton className="h-12 w-12" />
              <Skeleton className="h-12 w-12" />
            </div>
          </div>
        </div>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  // Show "Product not found" only when loading is complete and product is undefined
  if (!isLoading && !product) {
    return (
      <div className="container px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Product not found</h1>
        <Link to="/products">
          <Button>Back to Shop</Button>
        </Link>
      </div>
    );
  }

  const relatedProducts = Array.isArray(all) ? all.filter((p) => p && String(p.id) !== String(id)).slice(0, 4) : [];
  const images = (product?.images && Array.isArray(product.images) ? product.images : []).filter((u) => typeof u === "string" && u && !u.startsWith("blob:"));
  const mainImageUrl = (images[selectedImage] ?? images[0]) || "/placeholder.svg";
  const reviews = product?.reviews && Array.isArray(product.reviews) ? product.reviews : [];
  const rating = Number(product?.rating) ?? 0;
  const price = Number(product?.price) ?? 0;
  const stock = Number(product?.stock) ?? 0;
  const measurements = product?.measurements && typeof product.measurements === "object" ? product.measurements : { length: "—", width: "—" };

  return (
    <div>
      <div className="container px-4 py-8">
        <div className="grid md:grid-cols-[88px_1fr_1fr] gap-4 mb-16">
          {/* Desktop: thumbnails column (main image first) */}
          <div className="hidden md:flex md:flex-col gap-1 shrink-0">
            {images.length > 0 && images.map((image, index) => {
              const isMain = index === 0;
              const label = isMain ? "Main Image" : `Image ${index}`;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => setSelectedImage(index)}
                  className={`relative w-[88px] h-[88px] shrink-0 rounded-md overflow-hidden border-2 flex items-center justify-center bg-muted/30 ${
                    selectedImage === index ? "border-primary" : "border-transparent"
                  }`}
                  title={label}
                >
                  <img
                    src={image || "/placeholder.svg"}
                    alt={`${product.name} ${index + 1}`}
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-0.5 py-0.5 text-center font-medium truncate">
                    {label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main image + mobile thumbnails */}
          <div className="min-w-0">
            <div className="relative w-full max-w-[400px] aspect-square rounded-lg overflow-hidden border border-border bg-muted/20 flex items-center justify-center">
              <img
                src={mainImageUrl}
                alt={product.name}
                className="w-full h-full object-contain"
                onError={() => setSelectedImage(0)}
              />
              {product.discount && (
                <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground">
                  {product.discount}% OFF
                </Badge>
              )}
            </div>
            {images.length > 0 && (
              <div className="md:hidden flex gap-2 overflow-x-auto pb-2 mt-3">
                {images.map((image, index) => {
                  const isMain = index === 0;
                  const label = isMain ? "Main" : `${index}`;
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setSelectedImage(index)}
                      className={`relative flex-shrink-0 w-14 h-14 rounded-md overflow-hidden border-2 bg-muted/20 flex items-center justify-center ${
                        selectedImage === index ? "border-primary" : "border-transparent"
                      }`}
                      title={isMain ? "Main Image" : `Image ${index}`}
                    >
                      <img
                        src={image || "/placeholder.svg"}
                        alt={`${product.name} ${index + 1}`}
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-[8px] px-0.5 py-0 text-center font-medium">
                        {label}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="space-y-6">
            <div>
              <h1 className="font-serif text-3xl md:text-4xl font-bold mb-2">
                {product.name}
              </h1>
              <p className="text-muted-foreground">{product?.brand ?? ""}</p>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`h-5 w-5 ${
                      i < Math.floor(rating)
                        ? "fill-accent text-accent"
                        : "text-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm text-muted-foreground">
                {rating} ({reviews.length} reviews)
              </span>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold">
                ₹{price.toLocaleString()}
              </span>
              {product?.originalPrice != null && (
                <span className="text-xl text-muted-foreground line-through">
                  ₹{Number(product.originalPrice).toLocaleString()}
                </span>
              )}
              {(product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0)) > 0 && (
                <Badge variant="secondary">Save ₹{((product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0))).toLocaleString()}</Badge>
              )}
            </div>

            <div className="space-y-4">
              {Array.isArray(product.colorLinks) && product.colorLinks.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Color</h3>
                  <div className="flex gap-2">
                    {product.colorLinks.map((c) => (
                      <a key={c.image + c.url} href={c.url} className="w-12 h-12 rounded-md overflow-hidden border bg-card flex items-center justify-center">
                        <img src={c.image || "/placeholder.svg"} alt="color" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center border rounded-lg">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                >
                  -
                </Button>
                <span className="px-4 py-2">{quantity}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuantity(Math.min(stock, quantity + 1))}
                >
                  +
                </Button>
              </div>
              <span className="text-sm text-muted-foreground">
                {stock} in stock
              </span>
            </div>

            <div className="flex gap-3">
              <Button size="sm" className="flex-1" onClick={() => {
                addToCart(product, quantity);
                toast.success("Product is added to cart");
              }}>
                <ShoppingCart className="h-4 w-4 mr-2" />
                Add to Cart
              </Button>
              <Button size="sm" variant="outline" onClick={() => { 
                toggleWishlist(product);
                if (product && product.id) {
                  setWish(isWishlisted(String(product.id)));
                } else {
                  setWish(false);
                }
              }}>
                <Heart className={`h-4 w-4 ${wish ? "text-red-500 fill-red-500" : "text-muted-foreground"}`} />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const url = window.location.href;
                  const title = product?.name ?? document.title;
                  const text = title;
                  if (navigator.share) {
                    try {
                      await navigator.share({ title, text, url });
                      toast.success("Shared");
                    } catch (e) {
                      if ((e as Error).name !== "AbortError") {
                        await navigator.clipboard.writeText(url);
                        toast.success("Link copied to clipboard");
                      }
                    }
                  } else {
                    await navigator.clipboard.writeText(url);
                    toast.success("Link copied to clipboard");
                  }
                }}
              >
                <Share2 className="h-4 w-4" />
              </Button>
            </div>

            

            
          </div>
        </div>

        {/* Product Details Tabs */}
        <Tabs defaultValue="details" className="mb-16">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="care">Care Instructions</TabsTrigger>
            <TabsTrigger value="reviews">Reviews ({reviews.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="details" className="mt-6 space-y-6">
            
            <div>
              <h3 className="font-semibold mb-2">Size & Fit</h3>
              <p className="text-muted-foreground">Saree: {measurements.length}; Width: {measurements.width}</p>
              <p className="text-muted-foreground">Blouse: Unstitched</p>
            </div>
            
            <div>
              <h3 className="font-semibold mb-2">Measurements</h3>
              <p className="text-muted-foreground">Length: {measurements.length}, Width: {measurements.width}</p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Occasion</h3>
              <p className="text-muted-foreground">{product?.occasion || "All occasions"}</p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">Product Code</h3>
              <p className="text-muted-foreground">{product.id}</p>
              <p className="text-xs text-muted-foreground">Note: Product color may slightly vary due to lighting or monitor settings.</p>
            </div>
          </TabsContent>
          <TabsContent value="care" className="mt-6">
            <p className="text-muted-foreground">{product?.care ?? "—"}</p>
          </TabsContent>
          <TabsContent value="reviews" className="mt-6 space-y-6">
            {reviews.length > 0 ? (
              reviews.map((review) => (
                <div key={review.id} className="border-b pb-6">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="font-semibold">{review.author}</p>
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`h-4 w-4 ${
                              i < review.rating ? "fill-accent text-accent" : "text-muted"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-sm text-muted-foreground">{review.date}</span>
                  </div>
                  <p className="text-muted-foreground">{review.comment}</p>
                  {Array.isArray(review.images) && review.images.length > 0 ? (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {review.images.slice(0,3).map((src, idx) => (
                        <a key={src + String(idx)} href={src || "/placeholder.svg"} target="_blank" rel="noopener noreferrer">
                          <img src={src || "/placeholder.svg"} alt="rev" className="w-full h-20 rounded-md object-cover border" />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="text-muted-foreground">No reviews yet. Be the first to review!</p>
            )}
          </TabsContent>
        </Tabs>

        {/* Related Products */}
        <div className="relative">
          <h2 className="font-serif text-3xl font-bold mb-6">You May Also Like</h2>
          <div className="flex items-stretch gap-4 overflow-x-auto overflow-y-hidden scroll-smooth scrollbar-hide snap-x snap-mandatory pb-2 -mx-1 px-1" ref={relatedScrollRef}>
            {relatedProducts.map((product) => (
              <div key={product.id} className="flex-shrink-0 w-[calc(50%-0.5rem)] sm:w-[calc(33.333%-0.44rem)] lg:w-[calc(25%-0.5rem)] snap-center">
                <ProductCard product={product} compact />
              </div>
            ))}
          </div>
          {relatedProducts.length > 2 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 z-10 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-background/90 shadow-md border flex"
                onClick={() => relatedScrollRef.current?.scrollBy({ left: -relatedScrollRef.current.clientWidth, behavior: "smooth" })}
              >
                <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 z-10 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-background/90 shadow-md border flex"
                onClick={() => relatedScrollRef.current?.scrollBy({ left: relatedScrollRef.current.clientWidth, behavior: "smooth" })}
              >
                <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
