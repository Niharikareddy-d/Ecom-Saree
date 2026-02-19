import { ArrowLeft, Minus, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useEffect, useState } from "react";
import type { CartItem } from "@/types/product";
import { getCart, updateQuantity, removeFromCart } from "@/lib/cart";
import { toast } from "@/components/ui/sonner";

const Cart = () => {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState<CartItem[]>(getCart());
  
  useEffect(() => {
    // Initial load
    setCartItems(getCart());
  }, []);
  
  useEffect(() => {
    const handler = () => {
      const updatedCart = getCart();
      setCartItems(updatedCart);
    };
    window.addEventListener("cart:update", handler as EventListener);
    window.addEventListener("storage", handler);
    // Also listen for custom events from cart updates
    return () => {
      window.removeEventListener("cart:update", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);
  const subtotal: number = cartItems.reduce((sum, it) => sum + it.product.price * it.quantity, 0);
  const shipping: number = 0;
  const total: number = subtotal + shipping;

  if (cartItems.length === 0) {
    return (
      <div className="container px-4 py-16">
        <Button
          variant="ghost"
          size="sm"
          className="mb-4 -ml-2 text-muted-foreground hover:text-foreground"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h1 className="font-serif text-3xl md:text-4xl font-bold">Your Cart</h1>
          <p className="text-muted-foreground">Your cart is empty</p>
          <Link to="/products">
            <Button size="lg">Continue Shopping</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container px-4 py-6 sm:py-8 min-w-0 overflow-x-hidden">
      <Button
        variant="ghost"
        size="sm"
        className="mb-4 -ml-2 text-muted-foreground hover:text-foreground"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back
      </Button>
      <h1 className="font-serif text-2xl sm:text-4xl font-bold mb-6 sm:mb-8">Shopping Cart</h1>

      <div className="grid lg:grid-cols-3 gap-6 lg:gap-8 min-w-0">
        <div className="lg:col-span-2 space-y-4 min-w-0 overflow-hidden">
          {cartItems.map(({ product, quantity }) => (
            <div key={product.id} className="border rounded-lg p-3 sm:p-4 min-w-0 overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
                <Link to={`/product/${encodeURIComponent(product.id)}`} className="flex items-center gap-3 sm:gap-4 hover:opacity-80 transition-opacity min-w-0 flex-1 overflow-hidden">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 overflow-hidden rounded-md">
                    <img src={product.images?.[0] ?? "/placeholder.svg"} alt={product.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 overflow-hidden max-w-full">
                    <p className="font-semibold truncate block w-full" title={product.name}>{product.name}</p>
                    <p className="text-sm text-muted-foreground">₹{product.price.toLocaleString()}</p>
                    {product.stock !== undefined && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {product.stock} available in stock
                      </p>
                    )}
                  </div>
                </Link>
                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <div className="flex items-center border rounded-lg">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (quantity === 1) {
                          // Remove product when quantity is 1 and user clicks minus
                          await removeFromCart(product.id);
                          setCartItems(getCart());
                        } else {
                          const newQty = quantity - 1;
                          const result = await updateQuantity(product.id, newQty);
                          if (!result.success && result.message) {
                            toast.error(result.message);
                          } else {
                            setCartItems(getCart());
                          }
                        }
                      }}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="px-3 sm:px-4 py-2 min-w-[2.5rem] sm:min-w-[3rem] text-center text-sm">{quantity}</span>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const newQty = quantity + 1;
                        if (newQty > (product.stock || 0)) {
                          toast.error(`Only ${product.stock} items available in stock. Cannot exceed available quantity.`);
                          return;
                        }
                        const result = await updateQuantity(product.id, newQty);
                        if (!result.success && result.message) {
                          toast.error(result.message);
                        } else {
                          setCartItems(getCart());
                        }
                      }}
                      disabled={quantity >= (product.stock || 0)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <Button 
                    variant="destructive" 
                    size="icon" 
                    className="h-9 w-9 sm:h-10 sm:w-10 shrink-0"
                    onClick={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      await removeFromCart(product.id);
                      setCartItems(getCart());
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="order-first lg:order-none">
          <div className="bg-card rounded-lg p-4 sm:p-6 sticky top-20 sm:top-24">
            <h2 className="font-serif text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Order Summary</h2>
            
            <div className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-semibold">₹{subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span className="font-semibold">
                  {shipping === 0 ? "FREE" : `₹${shipping.toLocaleString()}`}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg">
                <span className="font-semibold">Total</span>
                <span className="font-bold">₹{total.toLocaleString()}</span>
              </div>
            </div>

            <Link to="/checkout">
              <Button size="lg" className="w-full h-11 sm:h-12">
                Proceed to Checkout
              </Button>
            </Link>

            <Link to="/products">
              <Button variant="ghost" className="w-full mt-2 sm:mt-3 h-10">
                Continue Shopping
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
