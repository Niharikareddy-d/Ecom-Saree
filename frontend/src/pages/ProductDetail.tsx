import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Heart, Share2, ShoppingCart, Star, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getProduct, getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ProductCard from "@/components/ProductCard";
import { addToCart } from "@/lib/cart";
import { authFetch, getToken } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { Skeleton } from "@/components/ui/skeleton";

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
  const qc = useQueryClient();
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState("");
  const [deliveryMsg, setDeliveryMsg] = useState<string | null>(null);
  const [wish, setWish] = useState(false);
  const [ratingSel, setRatingSel] = useState(0);
  const [comment, setComment] = useState("");
  const [revImages, setRevImages] = useState<File[]>([]);
  const [canReview, setCanReview] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
  }, [id, product]);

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

  useEffect(() => {
    (async () => {
      try {
        if (!getToken()) { setCanReview(false); return; }
        const res = await authFetch("/api/orders");
        if (!res.ok) { setCanReview(false); return; }
        const list = await res.json();
        const ok = Array.isArray(list) && list.some((o: { items?: { productId?: string }[] }) => (o.items || []).some((it) => it.productId === id));
        setCanReview(ok);
      } catch { setCanReview(false); }
    })();
  }, [id]);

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
  const reviews = product?.reviews && Array.isArray(product.reviews) ? product.reviews : [];
  const rating = Number(product?.rating) ?? 0;
  const price = Number(product?.price) ?? 0;
  const stock = Number(product?.stock) ?? 0;
  const measurements = product?.measurements && typeof product.measurements === "object" ? product.measurements : { length: "—", width: "—" };

  return (
    <div>
      <div className="container px-4 py-8">
        <div className="grid md:grid-cols-[88px_minmax(0,520px)_1fr] gap-4 mb-16">
          <div className="hidden md:flex md:flex-col gap-1">
            {images.length > 1 && images.slice(1).map((image, index) => (
              <button
                key={index}
                onClick={() => setSelectedImage(index + 1)}
                className={`relative w-full aspect-square rounded-md overflow-hidden border-2 ${
                  selectedImage === index + 1 ? "border-primary" : "border-transparent"
                }`}
              >
                <img
                  src={image || "/placeholder.svg"}
                  alt={`${product.name} ${index + 2}`}
                  className="w-full h-full object-contain"
                />
              </button>
            ))}
          </div>

          <div>
            <div className="relative mb-4 max-w-[520px] min-h-[300px] flex items-center justify-center bg-card rounded-lg overflow-hidden">
              <img
                src={(images && images[selectedImage]) || "/placeholder.svg"}
                alt={product.name}
                className="max-w-full max-h-[70vh] w-auto h-auto object-contain"
              />
              {product.discount && (
                <Badge className="absolute top-4 left-4 bg-primary text-primary-foreground">
                  {product.discount}% OFF
                </Badge>
              )}
            </div>

            {images.length > 1 && (
              <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
                {images.slice(1).map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index + 1)}
                    className={`flex-shrink-0 w-16 h-16 rounded-md overflow-hidden border-2 ${
                      selectedImage === index + 1 ? "border-primary" : "border-transparent"
                    }`}
                  >
                    <img
                      src={image || "/placeholder.svg"}
                      alt={`${product.name} ${index + 2}`}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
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
              <h3 className="font-semibold">Delivery Date Check</h3>
              <div className="flex gap-2 max-w-sm">
                <Input
                  placeholder="Enter Pincode"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    const ok = /^\d{6}$/.test(pincode);
                    setDeliveryMsg(ok ? "Delivery available" : "Enter 6-digit pincode");
                  }}
                >
                  Check
                </Button>
              </div>
              {deliveryMsg && <p className="text-sm text-muted-foreground">{deliveryMsg}</p>}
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
              <Button size="lg" className="flex-1" onClick={() => addToCart(product, quantity)}>
                <ShoppingCart className="h-5 w-5 mr-2" />
                Add to Cart
              </Button>
              <Button size="lg" variant="outline" onClick={() => { 
                toggleWishlist(product);
                // Update state immediately - the write() function already updated localStorage
                if (product && product.id) {
                  setWish(isWishlisted(String(product.id)));
                } else {
                  setWish(false);
                }
              }}>
                <Heart className={`h-5 w-5 ${wish ? "text-red-500 fill-red-500" : "text-muted-foreground"}`} />
              </Button>
              <Button size="lg" variant="outline">
                <Share2 className="h-5 w-5" />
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
            {canReview ? (
              <div className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  {[...Array(5)].map((_, i) => (
                    <button key={i} onClick={() => setRatingSel(i + 1)} aria-label="rate" className="p-1">
                      <Star className={`h-5 w-5 ${i < ratingSel ? "fill-accent text-accent" : "text-muted"}`} />
                    </button>
                  ))}
                </div>
                <textarea className="w-full border rounded-md p-2" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write Your Review" />
                <div className="flex items-center gap-2">
                  <input id="rev-images" type="file" accept="image/*" multiple className="hidden" onChange={(e) => {
                    const list = Array.from(e.target.files || []).slice(0,3);
                    setRevImages(list);
                  }} />
                  <Button variant="secondary" onClick={() => (document.getElementById("rev-images") as HTMLInputElement | null)?.click()}>Add Images</Button>
                  <span className="text-xs text-muted-foreground">Up to 3 images</span>
                </div>
                <div className="flex gap-2">
                  {revImages.map((f, idx) => (
                    <img key={String(idx)} src={URL.createObjectURL(f)} className="w-16 h-16 rounded-md object-cover border" />
                  ))}
                </div>
                <Button onClick={async () => {
                  try {
                    if (!ratingSel) return;
                    let urls: string[] = [];
                    if (revImages.length) {
                      const fd = new FormData();
                      revImages.forEach((f) => fd.append("files", f));
                      const upRes = await authFetch("/api/upload-public", { method: "POST", body: fd });
                      const up = await upRes.json();
                      urls = up.urls || [];
                    }
                    const res = await authFetch(`/api/products/${id}/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating: ratingSel, comment, images: urls }) });
                    if (res.ok) {
                      setRatingSel(0); setComment(""); setRevImages([]);
                      qc.invalidateQueries({ queryKey: ["product", id] });
                      qc.refetchQueries({ queryKey: ["product", id] });
                    }
                  } catch (e) { void e; }
                }}>Submit Review</Button>
              </div>
            ) : null}
          </TabsContent>
        </Tabs>

        {/* Related Products */}
        <div>
          <h2 className="font-serif text-3xl font-bold mb-8">You May Also Like</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {relatedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
