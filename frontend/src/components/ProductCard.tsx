import { Link } from "react-router-dom";
import { Heart, ShoppingCart } from "lucide-react";
import { Product } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { addToCart } from "@/lib/cart";

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

const ProductCard = ({ product, compact }: ProductCardProps) => {
  const [wish, setWish] = useState(false);
  
  const updateWishState = () => {
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
  };
  
  useEffect(() => {
    updateWishState();
  }, [product?.id]);
  
  useEffect(() => {
    const handler = () => {
      updateWishState();
    };
    window.addEventListener("wishlist:update", handler as EventListener);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
    };
  }, [product?.id]);
  
  // Ensure product ID is valid and properly encoded
  if (!product || !product.id) return null;
  
  const productId = String(product.id);
  
  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
    // Update state immediately - the write() function already updated localStorage
    updateWishState();
  };
  
  return (
    <div className="group relative">
      <Link to={`/product/${encodeURIComponent(productId)}`}>
        <div className={`relative overflow-hidden rounded-lg bg-card ${compact ? "aspect-[3/4]" : "aspect-square"} mb-3`}>
          <img
            src={(product.images?.[0] && !String(product.images?.[0]).startsWith("blob:")) ? product.images![0] : "/placeholder.svg"}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {product.discount && (
            <Badge className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 text-[10px] px-1.5 py-0 sm:text-xs sm:px-2.5 sm:py-0.5 bg-primary text-primary-foreground border-0">
              {product.discount}% OFF
            </Badge>
          )}
          <div className="absolute top-3 right-3 flex flex-col gap-2">
            <button
              onClick={handleWishlistToggle}
              className="cursor-pointer p-1 hover:opacity-80 transition-opacity"
              aria-label="Add to wishlist"
            >
              <Heart className={`h-5 w-5 ${wish ? "text-red-500 fill-red-500" : "text-white drop-shadow-lg"}`} />
            </button>
          </div>
        </div>
      </Link>

      <div className="space-y-2">
        <Link to={`/product/${encodeURIComponent(productId)}`}>
          <h3 className={`font-serif ${compact ? "text-base" : "text-lg"} font-semibold hover:text-primary transition-colors`}>
            {product.name}
          </h3>
        </Link>
        
        <div className="flex items-center gap-2">
          <span className={`${compact ? "text-base" : "text-lg"} font-semibold`}>₹{(Number(product.price) ?? 0).toLocaleString()}</span>
          {product.originalPrice && (
            <span className="text-sm text-muted-foreground line-through">
              ₹{product.originalPrice.toLocaleString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <div className="flex">
            {[...Array(5)].map((_, i) => (
              <span
                key={i}
                className={`${compact ? "text-xs" : "text-sm"} ${
                  i < Math.floor(product.rating || 0) ? "text-accent" : "text-muted"
                }`}
              >
                ★
              </span>
            ))}
          </div>
          <span className={`${compact ? "text-xs" : "text-sm"} text-muted-foreground`}>
            ({(product.reviews && Array.isArray(product.reviews) ? product.reviews.length : 0)})
          </span>
        </div>

        <Button className="w-full mt-2" variant="outline" size={compact ? "sm" : "default"} onClick={() => addToCart(product, 1)}>
          <ShoppingCart className="h-4 w-4 mr-2" />
          Add to Cart
        </Button>
      </div>
    </div>
  );
};

export default ProductCard;
