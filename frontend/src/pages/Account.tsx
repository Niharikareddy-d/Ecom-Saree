import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { User, Package, MapPin, Heart, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authFetch, clearAuth, getRole, getToken, getEmail } from "@/lib/auth";
import { isValidEmailFormat } from "@/lib/validation";
import type { Product } from "@/types/product";
import { getWishlist, removeFromWishlist, syncWishlistFromServer } from "@/lib/wishlist";
import { addToCart } from "@/lib/cart";

const Account = () => {
  type Profile = { email: string; name?: string; role?: string } | null;
  const [profile, setProfile] = useState<Profile>(null);
  const role = getRole();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get("tab");
  const activeTab = tabFromUrl === "wishlist" || tabFromUrl === "orders" ? tabFromUrl : "profile";

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          // Backend now returns data directly, not nested under 'user'
          setProfile({
            email: data.email || null,
            name: data.name || null,
            role: data.role || null
          } as Profile);
        }
      } catch (e) {
        // If API fails, try to get email from token
        const email = getEmail();
        if (email) {
          setProfile({
            email: email,
            name: null,
            role: role || null
          } as Profile);
        }
      }
    })();
  }, [role]);

  useEffect(() => {
    if (!getToken()) navigate("/login");
  }, [navigate]);

  if (role === "admin") {
    return (
      <div className="container px-4 py-16 text-center">
        <h1 className="font-serif text-3xl md:text-4xl font-bold mb-4">Admin Account</h1>
        <p className="text-muted-foreground mb-6">Admins manage products from the Admin Panel.</p>
        <div className="flex items-center justify-center gap-4">
          <a href="/admin" className="inline-block">
            <Button>Go to Admin Panel</Button>
          </a>
          <Button
            variant="outline"
            onClick={() => {
              clearAuth();
              navigate("/login");
            }}
          >
            Logout
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-serif text-3xl md:text-4xl font-bold">My Account</h1>
          <Button
            variant="outline"
            onClick={() => {
              clearAuth();
              try { localStorage.removeItem("cart_items"); localStorage.removeItem("wishlist_items"); } catch { void 0; }
              navigate("/login");
            }}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setSearchParams(v === "profile" ? {} : { tab: v })} className="space-y-8">
          <TabsList className="flex w-full flex-wrap sm:flex-nowrap gap-1 sm:gap-0 sm:grid sm:grid-cols-3">
            <TabsTrigger value="profile" className="flex-shrink-0">
              <User className="h-4 w-4 sm:mr-2 shrink-0" />
              <span className="whitespace-nowrap">Profile</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex-shrink-0">
              <Package className="h-4 w-4 sm:mr-2 shrink-0" />
              <span className="whitespace-nowrap">Orders</span>
            </TabsTrigger>
            <TabsTrigger value="wishlist" className="flex-shrink-0">
              <Heart className="h-4 w-4 sm:mr-2 shrink-0" />
              <span className="whitespace-nowrap">Wishlist</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <div className="bg-card rounded-lg p-6">
              <h2 className="font-serif text-2xl font-bold mb-4">Profile Details</h2>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b"><span className="text-muted-foreground">Full Name</span><span>{profile?.name?.trim() || "- not added -"}</span></div>
                <div className="flex justify-between py-2"><span className="text-muted-foreground">Email ID</span><span>{(() => { const e = profile?.email || getEmail(); return e && isValidEmailFormat(e) ? e : "- not added -"; })()}</span></div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="orders">
            <OrdersContent />
          </TabsContent>

          

          <TabsContent value="wishlist">
            <WishlistContent />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

const WishlistContent = () => {
  const [items, setItems] = useState<Product[]>([] as Product[]);
  
  const updateItems = () => {
    setItems(getWishlist());
  };
  
  useEffect(() => {
    // Sync from server if user is logged in
    const token = getToken();
    if (token) {
      syncWishlistFromServer().then(() => {
        updateItems();
      }).catch(() => {
        updateItems();
      });
    } else {
      updateItems();
    }
  }, []);
  
  useEffect(() => {
    const handler = () => {
      updateItems();
    };
    window.addEventListener("wishlist:update", handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);

  if (!items.length) {
    return (
      <div className="bg-card rounded-lg p-6">
        <h2 className="font-serif text-2xl font-bold mb-6">My Wishlist</h2>
        <div className="text-center py-12">
          <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">Your wishlist is empty</p>
          <Link to="/products">
            <Button className="mt-4">Browse Products</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-lg p-6">
      <h2 className="font-serif text-2xl font-bold mb-6">My Wishlist</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {items.map((p) => {
          const priceStr = `₹${Number(p.price).toLocaleString()}`;
          return (
            <div key={p.id} className="border rounded-lg p-5 flex gap-4 min-w-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 overflow-hidden rounded-md">
                <img src={p.images?.[0] ?? "/placeholder.svg"} alt={p.name} className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
                <p className="font-semibold truncate" title={p.name}>{p.name}</p>
                <p className="text-sm text-muted-foreground truncate" title={priceStr}>{priceStr}</p>
                <div className="flex gap-2 mt-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => addToCart(p, 1)}>
                    Add to Cart
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => {
                    if (p.id) {
                      removeFromWishlist(String(p.id));
                      updateItems();
                    }
                  }}>
                    Remove
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Account;
const itemStages = ["placed", "dispatched", "in_transit", "out_for_delivery", "delivered"] as const;
function itemStatusFromProgress(progress?: Record<string, number>): string {
  if (!progress) return "placed";
  for (let i = itemStages.length - 1; i >= 0; i--) {
    if (progress[itemStages[i]]) return itemStages[i];
  }
  return "placed";
}
type OrderItem = { productId?: string; trackingId?: string; image?: string; name: string; quantity: number; progress?: Record<string, number> };
type OrderT = { id: string; createdAt?: number; items?: OrderItem[]; status?: string };
const OrdersContent = () => {
  const [orders, setOrders] = useState<OrderT[]>([]);
  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch("/api/orders");
        if (res.ok) setOrders(await res.json());
      } catch (e) { void e; }
    })();
  }, []);
  if (!orders.length) {
    return (
      <div className="bg-card rounded-lg p-6">
        <h2 className="font-serif text-2xl font-bold mb-6">Order History</h2>
        <div className="text-center py-12">
          <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No orders yet</p>
          <Button className="mt-4" asChild>
            <a href="/cart">Go to Cart</a>
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="bg-card rounded-lg p-6 space-y-4">
      <div>
        <h2 className="font-serif text-2xl font-bold">Order History</h2>
      </div>
          {orders.map((o) => (
            <div key={o.id} className="border rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="font-medium">Order #{o.id}</div>
                <div className="text-sm text-muted-foreground">{new Date(o.createdAt || Date.now()).toLocaleDateString()}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(o.items || []).map((it: OrderItem, idx: number) => {
                  const status = itemStatusFromProgress(it.progress);
                  const statusLabel = status.replace(/_/g, " ");
                  return (
                    <a href={`/order/${o.id}`} key={it.productId ?? String(idx)} className="flex items-center gap-3 border rounded-md p-3 hover:bg-muted/50 transition-colors">
                      <div className="w-16 h-16 shrink-0 overflow-hidden rounded-md">
                        <img src={it.image || "/placeholder.svg"} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm truncate" title={it.name}>{it.name}</div>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                          {it.productId ? <div className="truncate" title={it.productId}>ID: <span className="font-mono">{it.productId.slice(0, 8)}…</span></div> : null}
                          {it.trackingId ? <div>Tracking: <span className="font-mono font-medium">{it.trackingId}</span></div> : null}
                          <div>Status: <span className="font-medium capitalize">{statusLabel}</span></div>
                          <div>Qty: {it.quantity}</div>
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>
              <div className="mt-2"><Button variant="secondary" asChild><a href={`/order/${o.id}`}>View Details</a></Button></div>
            </div>
          ))}
    </div>
  );
};
