import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Heart, Share2, ShoppingCart, ChevronLeft, ChevronRight, Loader2, Check, Truck, ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getProduct, getProducts } from "@/lib/api";
import { apiBase } from "@/lib/auth";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import ProductCard from "@/components/ProductCard";
import { addToCart, getCart } from "@/lib/cart";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
const ProductDetail = () => {
  const { id: rawId } = useParams();
  const navigate = useNavigate();
  // Decode the ID from URL (React Router should handle this, but we'll ensure it's decoded)
  const id = rawId ? decodeURIComponent(rawId) : undefined;
  
  const { data: product, isLoading } = useQuery<Product | undefined>({
    queryKey: ["product", id],
    queryFn: async () => {
      if (!id) return undefined;
      try {
        return await getProduct(id);
      } catch (error) {
        return undefined;
      }
    },
    enabled: !!id,
    refetchOnWindowFocus: true, // Refetch when user returns to tab so stock stays in sync
  });
  const { data: all } = useQuery<Product[]>({ queryKey: ["products"], queryFn: getProducts });
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-all"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/subcategories`);
      return res.json();
    },
  });
  const [selectedImage, setSelectedImage] = useState(0);
  const [wish, setWish] = useState(false);
  const [cartQuantity, setCartQuantity] = useState(0); // quantity in cart for this product (from getCart)
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const relatedScrollRef = useRef<HTMLDivElement>(null);

  const syncCartQuantity = () => {
    if (!product?.id) {
      setCartQuantity(0);
      return;
    }
    const items = getCart();
    const item = items.find((i) => i.product.id === product.id);
    setCartQuantity(item?.quantity ?? 0);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
    syncCartQuantity();
  }, [id, product]);

  useEffect(() => {
    const handler = () => syncCartQuantity();
    window.addEventListener("cart:update", handler);
    return () => window.removeEventListener("cart:update", handler);
  }, [product?.id]);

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
      <div className="container px-0 md:px-4 py-16">
        <div className="grid md:grid-cols-[88px_minmax(0,520px)_1fr] gap-4 mb-16">
          <div className="hidden md:flex md:flex-col gap-1">
            {[...Array(4)].map((_, index) => (
              <Skeleton key={index} className="w-[66px] aspect-[33/42] rounded-md" />
            ))}
          </div>
          <div>
            <Skeleton className="mb-4 aspect-[33/42] max-w-[520px] rounded-lg" />
            <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
              {[...Array(4)].map((_, index) => (
                <Skeleton key={index} className="flex-shrink-0 w-14 aspect-[33/42] rounded-md" />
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
      <div className="container px-0 md:px-4 py-16 text-center">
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
  const price = Number(product?.price) ?? 0;
  const stock = Number(product?.stock) ?? 0;
  const measurements = product?.measurements && typeof product.measurements === "object" ? product.measurements : { length: "—", width: "—" };
  
  // Determine category display: if product.category is a subcategory, show "Parent Category > Subcategory", else just "Category"
  const categoryDisplay = (() => {
    if (!product?.category) return "";
    const category = product.category;
    // Check if this category is a subcategory (exists in any subcategory list)
    for (const [parentCat, subs] of Object.entries(subsByCat)) {
      if (Array.isArray(subs) && subs.includes(category)) {
        return `${parentCat} > ${category}`;
      }
    }
    // Not a subcategory, just return the category
    return category;
  })();

  return (
    <div>
      <div className="container px-0 md:px-4 py-8">
        <div className="px-4 md:px-0">
          <Link 
            to="/products" 
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6 group"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
            <span className="text-sm font-medium">Back to Shop</span>
          </Link>
        </div>
        <div className="grid md:grid-cols-[calc(0.5in+66px)_minmax(0,491px)_1fr] gap-x-0 gap-y-2 md:gap-y-4 mb-16 px-4 md:px-0">
          {/* Desktop: thumbnails column — 0.5in from left, then tight gap to main image */}
          <div className="hidden md:flex md:flex-col gap-1 shrink-0 md:ml-[0.5in]">
            {images.length > 0 && images.map((image, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setSelectedImage(index)}
                className={`w-[66px] aspect-[33/42] shrink-0 rounded-md overflow-hidden flex items-center justify-center bg-background ${
                  selectedImage === index ? "ring-2 ring-primary ring-inset" : ""
                }`}
              >
                <img
                  src={image || "/placeholder.svg"}
                  alt={`${product.name} ${index + 1}`}
                  className="w-full h-full object-contain"
                />
              </button>
            ))}
          </div>

          {/* Main image — container shrinks to fit image (no white space, no zoom) */}
          <div className="min-w-0 relative z-10 flex flex-col items-center">
            <div className="relative inline-block max-w-[491px] max-h-[calc(100vh-8rem)] rounded-lg overflow-hidden">
              <img
                src={mainImageUrl}
                alt={product.name}
                className="block w-auto h-auto max-w-full max-h-[calc(100vh-8rem)] object-contain align-top"
                onError={() => setSelectedImage(0)}
              />
              {product.discount && (
                <Badge className="absolute top-2 left-2 z-20 bg-primary text-primary-foreground shadow-md pointer-events-none">
                  {product.discount}% OFF
                </Badge>
              )}
            </div>
            {images.length > 0 && (
              <div className="md:hidden flex gap-2 overflow-x-auto pb-2 mt-3">
                {images.map((image, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setSelectedImage(index)}
                    className={`flex-shrink-0 w-14 aspect-[33/42] rounded-md overflow-hidden bg-background flex items-center justify-center ${
                      selectedImage === index ? "ring-2 ring-primary ring-inset" : ""
                    }`}
                  >
                    <img
                      src={image || "/placeholder.svg"}
                      alt={`${product.name} ${index + 1}`}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info — reference: kalyansilks.com (title, price, Add to Cart, Buy It Now, stock, delivery, accordions) */}
          <div className="space-y-5">
            <div>
              <h1 className="font-serif text-2xl md:text-3xl font-bold mb-1">
                {product.name}
              </h1>
              {categoryDisplay && (
                <p className="text-muted-foreground text-sm">{categoryDisplay}</p>
              )}
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl font-bold">
                ₹{price.toLocaleString()}
              </span>
              {product?.originalPrice != null && (
                <span className="text-lg text-muted-foreground line-through">
                  ₹{Number(product.originalPrice).toLocaleString()}
                </span>
              )}
              {(product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0)) > 0 && (
                <Badge variant="secondary">Save ₹{((product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0))).toLocaleString()}</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Tax included. Shipping calculated at checkout.</p>

            <div className="flex items-center gap-4">
              <button
                type="button"
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                onClick={() => {
                  toggleWishlist(product);
                  if (product && product.id) setWish(isWishlisted(String(product.id)));
                  else setWish(false);
                }}
              >
                <Heart className={`h-4 w-4 ${wish ? "text-red-500 fill-red-500" : ""}`} />
                {wish ? "Remove from wishlist" : "Add to wishlist"}
              </button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const url = window.location.href;
                  const title = product?.name ?? document.title;
                  const text = `${title} - ${url}`;
                  
                  // Detect mobile device
                  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
                                   (window.matchMedia && window.matchMedia("(max-width: 768px)").matches);
                  
                  // On mobile, always try Web Share API first
                  // The Web Share API is available on mobile browsers when using HTTPS or localhost
                  // On mobile, always try Web Share API first (works on HTTPS or localhost)
                  if (isMobile) {
                    try {
                      // Try calling share API directly - don't check first
                      // If it doesn't exist, it will throw an error which we'll catch
                      await (navigator as any).share({ 
                        title, 
                        text, 
                        url 
                      });
                      // Success - share sheet opened
                      toast.success("Shared successfully");
                      return;
                    } catch (e: any) {
                      // User cancelled sharing - don't do anything
                      if (e?.name === "AbortError") {
                        return;
                      }
                      // Share API not available or failed
                      // This will fall through to clipboard fallback below
                      // Common reasons: not HTTPS/localhost, browser doesn't support it
                    }
                  }
                  
                  // Desktop: Try Web Share API if available
                  if (!isMobile && 'share' in navigator) {
                    try {
                      await (navigator as any).share({ 
                        title, 
                        text, 
                        url 
                      });
                      toast.success("Shared successfully");
                      return;
                    } catch (e: any) {
                      if (e?.name === "AbortError") {
                        return;
                      }
                    }
                  }
                  
                  // Desktop: Try Web Share API if available
                  if ('share' in navigator && typeof (navigator as any).share === 'function') {
                    try {
                      await (navigator as any).share({ 
                        title, 
                        text, 
                        url 
                      });
                      toast.success("Shared successfully");
                      return;
                    } catch (e) {
                      const error = e as Error;
                      if (error.name === "AbortError") {
                        return;
                      }
                      console.error("Share API failed:", error);
                    }
                  }
                  
                  // Fallback to clipboard (only if share API is not available or failed)
                  // On mobile, this should rarely happen if HTTPS is used
                  try {
                    // Check if clipboard API is available
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                      await navigator.clipboard.writeText(url);
                      toast.success("Link copied to clipboard");
                    } else {
                      // Fallback for older browsers - use textarea method
                      const textarea = document.createElement("textarea");
                      textarea.value = url;
                      textarea.style.position = "fixed";
                      textarea.style.opacity = "0";
                      textarea.style.left = "-999999px";
                      textarea.style.top = "0";
                      document.body.appendChild(textarea);
                      textarea.focus();
                      textarea.select();
                      try {
                        const successful = document.execCommand("copy");
                        if (successful) {
                          toast.success("Link copied to clipboard");
                        } else {
                          throw new Error("Copy command failed");
                        }
                      } catch (err) {
                        // If copy fails, show dialog with URL
                        setShareUrl(url);
                        setShowShareDialog(true);
                      }
                      document.body.removeChild(textarea);
                    }
                  } catch (clipboardError) {
                    // If clipboard fails, show dialog with URL
                    setShareUrl(url);
                    setShowShareDialog(true);
                  }
                }}
              >
                <Share2 className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="w-full md:w-[60%]"
                onClick={() => {
                  addToCart(product, 1);
                  toast.success("Product added to cart");
                  syncCartQuantity();
                }}
                disabled={stock < 1 || cartQuantity > 0}
              >
                {cartQuantity > 0 ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Added to Cart
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Add to Cart
                  </>
                )}
              </Button>
              <Button
                className="w-full md:w-[60%] bg-primary hover:bg-primary/90"
                onClick={() => {
                  if (cartQuantity === 0) addToCart(product, 1);
                  navigate("/checkout");
                }}
                disabled={stock < 1}
              >
                Buy It Now
              </Button>
            </div>

            <p className={`text-sm ${stock > 0 ? "text-muted-foreground" : "font-medium text-destructive"}`}>
              {stock > 0 ? `${stock} Item${stock !== 1 ? "s" : ""} in Stock` : "Sold Out"}
            </p>

            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <Truck className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p>Delivery within 5–6 working days</p>
                <Link to="/pages/terms-conditions" className="text-primary hover:underline text-xs mt-1 inline-block">Learn more</Link>
              </div>
            </div>

            {Array.isArray(product.colorLinks) && product.colorLinks.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2 text-sm">Color</h3>
                <div className="flex gap-2">
                  {product.colorLinks.map((c) => (
                    <a key={c.image + c.url} href={c.url} className="w-10 h-10 rounded-md overflow-hidden border bg-card flex items-center justify-center">
                      <img src={c.image || "/placeholder.svg"} alt="color" className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <Accordion type="single" collapsible defaultValue="product-details" className="w-full border-t">
              <AccordionItem value="product-details">
                <AccordionTrigger className="py-4 font-semibold text-left">Product Details</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4">
                  {product?.description ? (
                    <p className="leading-relaxed whitespace-pre-wrap mb-4">{product.description}</p>
                  ) : null}
                  <ul className="space-y-1.5 mb-4">
                    {product?.category && <li><strong className="text-foreground">Category</strong>: {product.category}</li>}
                    {Array.isArray(product?.fabrics) && product.fabrics.length > 0 && <li><strong className="text-foreground">Material</strong>: {product.fabrics.join(", ")}</li>}
                    {Array.isArray(product?.colors) && product.colors.length > 0 && <li><strong className="text-foreground">Color</strong>: {product.colors.join(", ")}</li>}
                    <li><strong className="text-foreground">Saree Length</strong>: {measurements.length}</li>
                    <li><strong className="text-foreground">Saree Width</strong>: {measurements.width}</li>
                    <li><strong className="text-foreground">Blouse</strong>: Unstitched</li>
                    {product?.occasion && <li><strong className="text-foreground">Occasion</strong>: {product.occasion}</li>}
                    <li><strong className="text-foreground">Product Code</strong>: {product.id}</li>
                  </ul>
                  {product?.details && <div className="whitespace-pre-wrap border-t pt-3 mt-3">{product.details}</div>}
                  <p className="text-xs mt-3">Note: Product color may slightly vary due to lighting or monitor settings.</p>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="care">
                <AccordionTrigger className="py-4 font-semibold text-left">Care Instructions</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4">
                  {product?.care ? (
                    <div className="leading-relaxed whitespace-pre-wrap">{product.care}</div>
                  ) : (
                    <p>Dry clean recommended for silk and embellished sarees. Store in a cool, dry place; fold in muslin or cotton. Avoid direct sunlight and plastic covers.</p>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>

        {/* Related Products */}
        <div className="relative px-4 md:px-0">
          <h2 className="font-serif text-3xl font-bold mb-6">You May Also Like</h2>
          <div className="flex items-stretch gap-4 overflow-x-auto overflow-y-hidden scroll-smooth scrollbar-hide snap-x snap-mandatory pb-2 -mx-4 md:mx-0 px-4 md:px-0" ref={relatedScrollRef}>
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
      
      {/* Share Dialog Fallback */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Product</DialogTitle>
            <DialogDescription>
              Copy this link to share the product:
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input 
              value={shareUrl} 
              readOnly 
              className="flex-1"
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
            <Button
              onClick={async () => {
                try {
                  if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(shareUrl);
                    toast.success("Link copied to clipboard");
                  } else {
                    const textarea = document.createElement("textarea");
                    textarea.value = shareUrl;
                    textarea.style.position = "fixed";
                    textarea.style.opacity = "0";
                    document.body.appendChild(textarea);
                    textarea.select();
                    document.execCommand("copy");
                    document.body.removeChild(textarea);
                    toast.success("Link copied to clipboard");
                  }
                  setShowShareDialog(false);
                } catch (error) {
                  toast.error("Failed to copy link");
                }
              }}
            >
              Copy
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductDetail;
