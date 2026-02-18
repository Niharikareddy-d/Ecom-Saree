import type { Product, CartItem } from "@/types/product";
import { authFetch, getToken } from "@/lib/auth";

function currentKey(): string {
  const token = getToken();
  if (!token) return "cart_items_guest";
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const email = (payload?.email || "guest").toString();
    return `cart_items_${email}`;
  } catch {
    return "cart_items_guest";
  }
}

function read(): CartItem[] {
  try {
    const raw = localStorage.getItem(currentKey());
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function write(items: CartItem[]) {
  localStorage.setItem(currentKey(), JSON.stringify(items));
  window.dispatchEvent(new Event("cart:update"));
}

export function getCart(): CartItem[] {
  return read();
}

export function getCount(): number {
  return read().reduce((sum, it) => sum + it.quantity, 0);
}

export function addToCart(product: Product, quantity = 1) {
  const token = getToken();
  if (!token) {
    const dest = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    window.location.href = dest;
    return;
  }
  const items = read();
  const idx = items.findIndex((i) => i.product.id === product.id);
  if (idx >= 0) {
    items[idx].quantity = Math.min((items[idx].quantity || 0) + quantity, product.stock);
  } else {
    items.push({ product, quantity });
  }
  write(items);
  if (token) {
    const q = items.find((i) => i.product.id === product.id)?.quantity || quantity;
    authFetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, quantity: q }),
    }).then(() => {
      syncCartFromServer().catch(() => {});
    }).catch(() => {});
  }
}

export async function updateQuantity(productId: string, quantity: number): Promise<{ success: boolean; message?: string }> {
  const token = getToken();
  if (!token) {
    const dest = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    window.location.href = dest;
    return { success: false };
  }
  const items = read();
  const idx = items.findIndex((i) => i.product.id === productId);
  if (idx >= 0) {
    const product = items[idx].product;
    
    if (quantity > (product.stock || 999999)) {
      return { 
        success: false, 
        message: `Only ${product.stock} items available in stock. Cannot exceed available quantity.` 
      };
    }
    
    const newQuantity = Math.max(1, Math.min(quantity, product.stock || 999999));
    items[idx].quantity = newQuantity;
    
    // Update localStorage first for immediate UI feedback
    write(items);
    
    // Mark that we have a pending update (with timestamp) to prevent sync from overwriting
    localStorage.setItem(`${currentKey()}_pending_update`, Date.now().toString());
    
    if (token) {
      try {
        // Update server and wait for it to complete
        const res = await authFetch("/api/cart", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, quantity: newQuantity }),
        });
        
        if (res.ok) {
          // Server updated successfully, clear pending flag
          localStorage.removeItem(`${currentKey()}_pending_update`);
          return { success: true };
        } else {
          // Server update failed, but keep local changes
          console.error("Failed to update cart on server:", await res.text());
          // Clear pending flag after a delay to allow retry
          setTimeout(() => {
            localStorage.removeItem(`${currentKey()}_pending_update`);
          }, 5000);
          return { success: true }; // Still return success since local update worked
        }
      } catch (error) {
        // If server update fails, log but keep local changes
        console.error("Failed to update cart on server:", error);
        // Clear pending flag after a delay to allow retry
        setTimeout(() => {
          localStorage.removeItem(`${currentKey()}_pending_update`);
        }, 5000);
        return { success: true }; // Still return success since local update worked
      }
    }
    return { success: true };
  }
  return { success: false, message: "Product not found in cart" };
}

export async function removeFromCart(productId: string) {
  const token = getToken();
  if (!token) {
    const dest = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    window.location.href = dest;
    return;
  }
  const items = read();
  const filteredItems = items.filter((i) => i.product.id !== productId);
  
  // Update localStorage first for immediate UI feedback
  write(filteredItems);
  
  // Mark that we have a pending update (with timestamp) to prevent sync from overwriting
  localStorage.setItem(`${currentKey()}_pending_update`, Date.now().toString());
  
  if (token) {
    try {
      // Use path parameter instead of query parameter
      const res = await authFetch(`/api/cart/${encodeURIComponent(productId)}`, { method: "DELETE" });
      if (res.ok) {
        // Server delete successful, clear pending flag
        localStorage.removeItem(`${currentKey()}_pending_update`);
      } else {
        // Server delete failed, but keep local changes
        console.error("Failed to remove item from cart on server");
        // Clear pending flag after a delay to allow retry
        setTimeout(() => {
          localStorage.removeItem(`${currentKey()}_pending_update`);
        }, 5000);
      }
    } catch (error) {
      // If server delete fails, still keep local changes
      console.error("Failed to remove item from cart on server:", error);
      // Clear pending flag after a delay to allow retry
      setTimeout(() => {
        localStorage.removeItem(`${currentKey()}_pending_update`);
      }, 5000);
    }
  }
}

/** Buy Now: replace cart with only this product (clears existing items) and sync to server. Use for "Buy It Now" flow. */
export async function buyNow(product: Product, quantity = 1): Promise<void> {
  const token = getToken();
  if (!token) {
    window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return;
  }
  const qty = Math.min(Math.max(1, quantity), product.stock || 999999);
  write([{ product, quantity: qty }]);
  try {
    await authFetch("/api/cart?all=1", { method: "DELETE" });
    await authFetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, quantity: qty }),
    });
  } catch (e) {
    console.error("buyNow sync failed:", e);
    throw e;
  }
}

export function clearCart() {
  const token = getToken();
  if (!token) {
    const dest = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    window.location.href = dest;
    return;
  }
  write([]);
  if (token) {
    authFetch(`/api/cart?all=1`, { method: "DELETE" })
      .then(() => { syncCartFromServer().catch(() => {}); })
      .catch(() => {});
  }
}

export async function syncCartFromServer() {
  const token = getToken();
  if (!token) return;
  
  // Don't sync if there's a recent pending update (within last 10 seconds) to prevent overwriting local changes
  const pendingUpdate = localStorage.getItem(`${currentKey()}_pending_update`);
  if (pendingUpdate) {
    const pendingTime = parseInt(pendingUpdate, 10);
    const now = Date.now();
    // If update was started less than 10 seconds ago, skip sync
    if (!isNaN(pendingTime) && (now - pendingTime) < 10000) {
      return; // Skip sync if there's a recent pending update
    } else {
      // Pending update is old, clear it
      localStorage.removeItem(`${currentKey()}_pending_update`);
    }
  }
  
  const res = await authFetch("/api/cart");
  if (!res.ok) return;
  const data = (await res.json()) as CartItem[];
  write(data);
}