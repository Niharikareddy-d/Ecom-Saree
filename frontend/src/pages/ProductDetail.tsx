import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { Heart, Share2, ShoppingCart, ChevronLeft, ChevronRight, Loader2, Check, Truck, ArrowLeft, X, ZoomIn, ZoomOut } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getProduct, getProducts } from "@/lib/api";
import { apiBase } from "@/lib/auth";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import ProductCard from "@/components/ProductCard";
import { addToCart, getCart, buyNow } from "@/lib/cart";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
const ProductDetail = () => {
  const { id: rawId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const stateFrom = (location.state as { from?: string } | null)?.from;
  const storedFrom = (() => {
    try {
      return sessionStorage.getItem("productsReturnUrl");
    } catch {
      return null;
    }
  })();
  const returnTo = stateFrom || storedFrom;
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
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryZoom, setGalleryZoom] = useState(1);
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

  const imagesLength = (product?.images && Array.isArray(product.images) ? product.images : []).filter(
    (u) => typeof u === "string" && u && !u.startsWith("blob:")
  ).length;

  // Gallery lightbox: body scroll lock, keyboard nav
  useEffect(() => {
    if (!galleryOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGalleryOpen(false);
        setGalleryZoom(1);
      } else if (e.key === "ArrowLeft" && imagesLength > 0) {
        setSelectedImage((i) => (i <= 0 ? imagesLength - 1 : i - 1));
      } else if (e.key === "ArrowRight" && imagesLength > 0) {
        setSelectedImage((i) => (i >= imagesLength - 1 ? 0 : i + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [galleryOpen, imagesLength]);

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
        <Button
        variant="outline"
        onClick={() => {
          if (returnTo) {
            try {
              sessionStorage.removeItem("productsReturnUrl");
            } catch {}
            navigate(returnTo, { replace: true });
          } else {
            navigate(-1);
          }
        }}
      >
        Back
      </Button>
      </div>
    );
  }

  const relatedProducts = Array.isArray(all) ? all.filter((p) => p && String(p.id) !== String(id)).slice(0, 30) : [];
  const images = (product?.images && Array.isArray(product.images) ? product.images : []).filter((u) => typeof u === "string" && u && !u.startsWith("blob:"));
  const mainImageUrl = (images[selectedImage] ?? images[0]) || "/placeholder.svg";
  const price = Number(product?.price) ?? 0;
  const stock = Number(product?.stock) ?? 0;
  // Determine category display: use parentCategory when set, else infer from subsByCat
  const categoryDisplay = (() => {
    if (!product?.category) return "";
    const parentCat = (product as Product & { parentCategory?: string })?.parentCategory;
    if (parentCat) return `${parentCat} > ${product.category}`;
    const category = product.category;
    for (const [par, subs] of Object.entries(subsByCat)) {
      if (Array.isArray(subs) && subs.includes(category)) {
        return `${par} > ${category}`;
      }
    }
    return category;
  })();

  return (
    <div>
      <div className="container px-0 md:px-4 py-8">
        <div className="px-4 md:px-0">
          <button
            type="button"
            onClick={() => {
              if (returnTo) {
                try {
                  sessionStorage.removeItem("productsReturnUrl");
                } catch {}
                navigate(returnTo, { replace: true });
              } else {
                navigate(-1);
              }
            }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6 group"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
            <span className="text-sm font-medium">Back</span>
          </button>
        </div>
        <div className="grid md:grid-cols-[calc(0.5in+66px)_minmax(320px,491px)_minmax(0,1fr)] gap-x-0 gap-y-2 md:gap-y-4 mb-16 px-4 md:px-0 md:items-start">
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

          {/* Main image — clickable to open gallery lightbox */}
          <div className="min-w-0 relative z-10 flex flex-col items-center">
            <button
              type="button"
              onClick={() => images.length > 0 && setGalleryOpen(true)}
              className="relative inline-block max-w-[491px] max-h-[calc(100vh-8rem)] rounded-lg overflow-hidden cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            >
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
            </button>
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

          {/* Product Info — fixed width, text wraps to next line */}
          <div className="space-y-5 min-w-0 overflow-hidden">
            <div>
              <h1 className="font-serif text-2xl md:text-3xl font-bold mb-1">
                <span className="break-words-safe">{product.name}</span>
              </h1>
              {categoryDisplay && (
                <p className="text-muted-foreground text-sm break-words-safe min-w-0">{categoryDisplay}</p>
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
                  
                  // Detect if we're on a mobile device (Android/iOS)
                  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
                                   (window.matchMedia && window.matchMedia("(max-width: 768px)").matches);
                  
                  // Check if Web Share API is available
                  // On Android Chrome, it may work even on HTTP, so we check more carefully
                  const hasShareAPI = 'share' in navigator && typeof (navigator as any).share === 'function';
                  
                  // On mobile devices, ALWAYS try Web Share API first (even if check fails, it might still work)
                  if (isMobile || hasShareAPI) {
                    try {
                      // Try Web Share API - will show native share sheet on mobile
                      // On Android Chrome, this often works even on HTTP
                      await (navigator as any).share({ 
                        title, 
                        text, 
                        url 
                      });
                      // Success - share sheet opened
                      // Don't show toast - native share sheet handles user feedback
                      return;
                    } catch (e: any) {
                      // User cancelled sharing - don't show any message
                      if (e?.name === "AbortError" || 
                          e?.message?.toLowerCase().includes("cancel") ||
                          e?.message?.toLowerCase().includes("abort")) {
                        return;
                      }
                      // If share API fails for other reasons, log for debugging
                      if (isMobile) {
                        console.log("Web Share API attempted but failed:", e?.name || e?.message || e);
                      }
                      // Fall through to clipboard fallback
                    }
                  }
                  
                  // Fallback to clipboard (only if share API is not available or failed)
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
                disabled={stock < 1}
                onClick={async () => {
                  try {
                    await buyNow(product, 1);
                    navigate("/checkout");
                  } catch {
                    toast.error("Failed to proceed. Please try again.");
                  }
                }}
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
                  <p><strong className="text-foreground">Product Code</strong>: {product?.id}</p>
                  <p className="text-xs mt-3">Note: Product color may slightly vary due to lighting or monitor settings.</p>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="care">
                <AccordionTrigger className="py-4 font-semibold text-left">Care Instructions</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4">
                  {product?.care ? (
                    <div className="leading-relaxed whitespace-pre-wrap break-words">{product.care}</div>
                  ) : null}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>

        {/* Related Products */}
        <div className="relative px-4 md:px-0">
          <h2 className="font-serif text-3xl font-bold mb-6">You May Also Like</h2>
          <div className="flex items-stretch gap-3 overflow-x-auto overflow-y-hidden scroll-smooth scrollbar-hide snap-x snap-mandatory pb-2 -mx-4 md:mx-0 px-4 md:px-0" ref={relatedScrollRef}>
            {relatedProducts.map((product) => (
              <div key={product.id} className="flex-shrink-0 w-[calc(50%-0.375rem)] sm:w-[calc(25%-0.56rem)] md:w-[calc(20%-0.6rem)] lg:w-[calc(12.5%-0.66rem)] xl:w-[calc(12.5%-0.66rem)] snap-center">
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
      
      {/* Image Gallery Lightbox — zoom, popup, toggle images */}
      {galleryOpen && images.length > 0 && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white"
          role="dialog"
          aria-modal="true"
          aria-label="Product image gallery"
        >
          <button
            type="button"
            onClick={() => { setGalleryOpen(false); setGalleryZoom(1); }}
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
            aria-label="Close gallery"
          >
            <X className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSelectedImage((i) => (i <= 0 ? images.length - 1 : i - 1))}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 p-3 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedImage((i) => (i >= images.length - 1 ? 0 : i + 1))}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 p-3 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
                aria-label="Next image"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}

          <div className="absolute top-4 left-4 flex items-center gap-1 z-10">
            <button
              type="button"
              onClick={() => setGalleryZoom((z) => Math.min(3, z + 0.5))}
              disabled={galleryZoom >= 3}
              className="p-2 rounded-full bg-black/5 hover:bg-black/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setGalleryZoom((z) => Math.max(0.5, z - 0.5))}
              disabled={galleryZoom <= 0.5}
              className="p-2 rounded-full bg-black/5 hover:bg-black/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center overflow-auto min-h-0 p-16 scrollbar-hide">
            <img
              src={images[selectedImage] || "/placeholder.svg"}
              alt={`${product.name} ${selectedImage + 1}`}
              className="max-w-full max-h-[85vh] object-contain transition-transform duration-200"
              style={{ transform: `scale(${galleryZoom})` }}
              draggable={false}
            />
          </div>

          {images.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-muted-foreground">
              {selectedImage + 1} / {images.length}
            </div>
          )}
        </div>
      )}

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
