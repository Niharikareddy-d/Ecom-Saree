import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, User, Search, Menu, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/SearchInput";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { getRole, getToken, clearAuth, apiBase, authFetch } from "@/lib/auth";
import { toast } from "@/components/ui/sonner";
import { clearCart, getCount, syncCartFromServer } from "@/lib/cart";
import { clearWishlist, syncWishlistFromServer } from "@/lib/wishlist";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { getEmail } from "@/lib/auth";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const [role, setRole] = useState<string | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [authed, setAuthed] = useState<boolean>(!!getToken());
  const [adminOrdersCount, setAdminOrdersCount] = useState<number>(0);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isUserNavActive = (path: string, category?: string) => {
    if (path !== "/products") return location.pathname === path;
    if (category) return location.pathname === "/products" && searchParams.get("category") === category;
    return location.pathname === "/products" && !searchParams.get("category");
  };
  const isAdminNavActive = (path: string) => location.pathname === path;
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  useEffect(() => {
    if (!authed && role !== "admin") {
      setUserName(null);
      return;
    }
    (async () => {
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const name = data.name != null && String(data.name).trim() !== "" ? String(data.name).trim() : null;
          setUserName(name);
        }
      } catch {
        setUserName(null);
      }
    })();
  }, [authed, role]);
  useEffect(() => {
    setRole(getRole());
    setCartCount(getCount());
    setAuthed(!!getToken());
    const token = getToken();
    if (token) {
      Promise.all([syncCartFromServer(), syncWishlistFromServer()]).then(() => {
        setCartCount(getCount());
      }).catch(() => {});
    }
    (async () => {
      try {
        const r = getRole();
        if (r === "admin") {
          const res = await authFetch("/api/admin/orders");
          if (res.ok) {
            const list: Array<{ createdAt?: number }> = await res.json();
            const lastSeen = Number(localStorage.getItem("admin_last_seen_orders_ts") || 0);
            const unseen = Array.isArray(list) ? list.filter((o) => Number(o.createdAt || 0) > lastSeen).length : 0;
            const onOrdersPage = location.pathname.startsWith("/admin/orders");
            if (onOrdersPage) {
              localStorage.setItem("admin_last_seen_orders_ts", String(Date.now()));
              setAdminOrdersCount(0);
            } else {
              setAdminOrdersCount(unseen);
            }
          }
        } else {
          setAdminOrdersCount(0);
        }
      } catch { setAdminOrdersCount(0); }
    })();
    const interval = setInterval(async () => {
      try {
        const r = getRole();
        const token2 = getToken();
        if (r !== "admin") return;
        const res = await authFetch("/api/admin/orders");
        if (!res.ok) return;
        const list: Array<{ createdAt?: number }> = await res.json();
        const lastSeen = Number(localStorage.getItem("admin_last_seen_orders_ts") || 0);
        const unseen = Array.isArray(list) ? list.filter((o) => Number(o.createdAt || 0) > lastSeen).length : 0;
        const prev = adminOrdersCount;
        setAdminOrdersCount(unseen);
        if (unseen > prev) toast(`${unseen} new order${unseen > 1 ? "s" : ""}`);
      } catch (e) { void e; }
    }, 30000);
    return () => clearInterval(interval);
  }, [location.pathname, adminOrdersCount]);
  useEffect(() => {
    const handler = () => {
      setRole(getRole());
      setCartCount(getCount());
      setAuthed(!!getToken());
    };
    window.addEventListener("storage", handler);
    window.addEventListener("cart:update", handler as EventListener);
    window.addEventListener("orders:update", handler as EventListener);
    return () => {
      window.removeEventListener("storage", handler);
      window.removeEventListener("orders:update", handler as EventListener);
    };
  }, []);

  const { data: footerPages = [] } = useQuery<{ slug: string; title: string }[]>({ 
    queryKey: ["footer-pages"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/pages`);
      if (!res.ok) return [];
      return res.json();
    },
    retry: false
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/settings`);
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    initialData: typeof window !== "undefined" ? (window as unknown as { __PRELOAD_SETTINGS__?: Record<string, unknown> }).__PRELOAD_SETTINGS__ ?? undefined : undefined,
  });

  useEffect(() => {
    if (settings?.siteTitle) {
      const desc = settings?.description?.trim();
      document.title = desc ? `${settings.siteTitle} - ${desc}` : settings.siteTitle;
    }
    if (settings?.faviconUrl) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
    if (settings?.description?.trim()) {
      const desc = settings.description.trim();
      let meta = document.querySelector("meta[name='description']") as HTMLMetaElement;
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "description";
        document.head.appendChild(meta);
      }
      meta.content = desc;
      let ogDesc = document.querySelector("meta[property='og:description']") as HTMLMetaElement;
      if (!ogDesc) {
        ogDesc = document.createElement("meta");
        ogDesc.setAttribute("property", "og:description");
        document.head.appendChild(ogDesc);
      }
      ogDesc.content = desc;
    }
  }, [settings]);

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!searchTerm.trim()) return;
    const params = new URLSearchParams();
    const currentCategory = new URLSearchParams(location.search).get("category");
    if (location.pathname === "/products" && (currentCategory === "sale" || currentCategory === "bestsellers")) {
      params.set("category", currentCategory);
    }
    params.set("query", searchTerm.trim());
    navigate(`/products?${params.toString()}`);
    setSearchTerm("");
    setSearchOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-64 max-w-[70%] flex-col border-r bg-background/60 backdrop-blur-md sm:max-w-[260px]">
                <nav className="flex flex-1 flex-col divide-y divide-border/40 pt-2">
                  {role === "admin" ? (
                    <>
                      <SheetClose asChild>
                        <Link to="/admin" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin") ? "text-primary" : ""}`}>
                          Admin Dashboard
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/lander-assets" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/lander-assets") ? "text-primary" : ""}`}>
                          Lander Assets
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/products" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/products") ? "text-primary" : ""}`}>
                          Manage Products
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/orders" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/orders") ? "text-primary" : ""}`}>
                          Orders
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/support" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/support") ? "text-primary" : ""}`}>
                          Support
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/blogs" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/blogs") ? "text-primary" : ""}`}>
                          Blogs
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/gallery" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/gallery") ? "text-primary" : ""}`}>
                          Gallery
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/admin/settings" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isAdminNavActive("/admin/settings") ? "text-primary" : ""}`}>
                          Settings
                        </Link>
                      </SheetClose>
                    </>
                  ) : (
                    <>
                      <SheetClose asChild>
                        <Link to="/" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${location.pathname === "/" ? "text-primary" : ""}`}>
                          Home
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/products" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/products") ? "text-primary" : ""}`}>
                          Shop
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/products?category=sale" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/products", "sale") ? "text-primary" : ""}`}>
                          Sale
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/products?category=bestsellers" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/products", "bestsellers") ? "text-primary" : ""}`}>
                          Best Sellers
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/pages/about-us" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/pages/about-us") ? "text-primary" : ""}`}>
                          About Us
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/blog" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/blog") ? "text-primary" : ""}`}>
                          Blog
                        </Link>
                      </SheetClose>
                    </>
                  )}
                </nav>
                {(authed || role === "admin") && (
                  <div className="mt-auto border-t border-border/50 pt-4">
                    <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
                    <div className="flex flex-col gap-2">
                      <SheetClose asChild>
                        <Link to={role === "admin" ? "/admin" : "/account"}>
                          <Button
                            variant="outline"
                            className="w-full justify-start gap-2 font-medium truncate"
                            size="sm"
                            title={role === "admin" ? "Admin Panel" : "My Account"}
                          >
                            <User className="h-4 w-4 shrink-0" />
                            <span className="truncate">
                              {role === "admin"
                                ? "Admin"
                                : userName || (getEmail() ? getEmail()!.split("@")[0] : null) || "My Account"}
                            </span>
                          </Button>
                        </Link>
                      </SheetClose>
                      <Button
                        variant="ghost"
                        className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
                        size="sm"
                        onClick={() => {
                          clearAuth();
                          clearCart();
                          clearWishlist();
                          setMenuOpen(false);
                          navigate("/login");
                        }}
                      >
                        <LogOut className="h-4 w-4" />
                        Logout
                      </Button>
                    </div>
                  </div>
                )}
              </SheetContent>
            </Sheet>

            <Link to="/" className="flex items-center">
              {settings?.logoUrl ? (
                <img src={settings.logoUrl} alt={settings.siteTitle || "Logo"} className="h-14 object-contain" />
              ) : (
                <span className="font-serif text-2xl font-bold text-primary">
                  {settings?.siteTitle || "Saree Elegance"}
                </span>
              )}
            </Link>

            {role !== "admin" && (
              <nav className="hidden md:flex items-center gap-0">
                <Link
                  to="/products"
                  className={`text-sm font-medium hover:text-primary transition-colors px-2 ${isUserNavActive("/products") ? "text-primary" : ""}`}
                >
                  Shop
                </Link>
                <Link
                  to="/products?category=sale"
                  className={`text-sm font-medium hover:text-primary transition-colors px-2 ${isUserNavActive("/products", "sale") ? "text-primary" : ""}`}
                >
                  Sale
                </Link>
                <Link
                  to="/products?category=bestsellers"
                  className={`text-sm font-medium hover:text-primary transition-colors px-2 ${isUserNavActive("/products", "bestsellers") ? "text-primary" : ""}`}
                >
                  Best Sellers
                </Link>
                <Link
                  to="/pages/about-us"
                  className={`text-sm font-medium hover:text-primary transition-colors px-2 ${isUserNavActive("/pages/about-us") ? "text-primary" : ""}`}
                >
                  About Us
                </Link>
                <Link
                  to="/blog"
                  className={`text-sm font-medium hover:text-primary transition-colors px-2 ${isUserNavActive("/blog") ? "text-primary" : ""}`}
                >
                  Blog
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2">
            {role !== "admin" && !["/blog", "/pages/about-us"].includes(location.pathname) && (
              <div className="hidden md:flex items-center gap-2">
                {searchOpen ? (
                  <>
                    <SearchInput
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSearch();
                      }}
                      placeholder="Type To Search"
                      className="w-[220px]"
                    />
                    <Button variant="ghost" size="icon" onClick={() => searchTerm.trim() ? handleSearch() : setSearchOpen(false)}>
                      <Search className="h-5 w-5" />
                    </Button>
                  </>
                ) : (
                  <Button variant="ghost" size="icon" onClick={() => setSearchOpen(true)}>
                    <Search className="h-5 w-5" />
                  </Button>
                )}
              </div>
            )}
            {role === "admin" && (
              <div className="hidden md:flex items-center gap-2">
                <Link to="/admin">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin") ? "text-primary" : ""}`}>
                    Admin Dashboard
                  </Button>
                </Link>
                <Link to="/admin/lander-assets">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/lander-assets") ? "text-primary" : ""}`}>
                    Lander Assets
                  </Button>
                </Link>
                <Link to="/admin/products">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/products") ? "text-primary" : ""}`}>
                    Manage Products
                  </Button>
                </Link>
                <Link to="/admin/orders">
                  <Button variant="ghost" className={`relative hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/orders") ? "text-primary" : ""}`}>
                    Orders
                    {adminOrdersCount > 0 && (
                      <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-red-500 animate-pulse" />
                    )}
                  </Button>
                </Link>
                <Link to="/admin/support">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/support") ? "text-primary" : ""}`}>
                    Support
                  </Button>
                </Link>
                <Link to="/admin/blogs">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/blogs") ? "text-primary" : ""}`}>
                    Blogs
                  </Button>
                </Link>
                <Link to="/admin/gallery">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/gallery") ? "text-primary" : ""}`}>
                    Gallery
                  </Button>
                </Link>
                <Link to="/admin/settings">
                  <Button variant="ghost" className={`hover:bg-transparent hover:text-primary ${isAdminNavActive("/admin/settings") ? "text-primary" : ""}`}>
                    Settings
                  </Button>
                </Link>
              </div>
            )}
            {role === "admin" ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <User className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="p-1">
                  <DropdownMenuLabel>{getEmail() || "Admin"}</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => { clearAuth(); clearCart(); clearWishlist(); navigate("/login"); }}>Logout</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : authed ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <User className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="p-1">
                  <DropdownMenuItem onSelect={() => navigate("/account")}>My Account</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate("/account?tab=wishlist")}>Wishlist</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate("/orders")}>Orders</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => { clearAuth(); clearCart(); clearWishlist(); navigate("/login"); }}>Logout</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link to="/login">
                <Button variant="ghost" size="icon">
                  <User className="h-5 w-5" />
                </Button>
              </Link>
            )}
            {role !== "admin" && (
              <Link to="/cart">
                <Button variant="ghost" size="icon" className="relative">
                  <ShoppingCart className="h-5 w-5" />
                  <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center">
                    {cartCount}
                  </span>
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-x-hidden min-w-0 w-full">{children}</main>

      {!location.pathname.startsWith("/admin") && !(location.pathname.startsWith("/order/") && role === "admin") && (
      <footer className="border-t bg-card">
        <div className="container px-4 py-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div>
              <h3 className="font-serif text-lg font-semibold mb-3">{settings?.siteTitle || "Saree Elegance"}</h3>
              <p className="text-sm text-muted-foreground">
                {settings?.description?.trim() || "Premium handcrafted sarees for every occasion"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-6 md:contents">
              <div>
                <h4 className="font-semibold mb-3">Support</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>
                    <Link to="/track-order" className="hover:text-foreground">Track Order</Link>
                  </li>
                  {(footerPages?.length
                    ? footerPages.filter((page) => page.slug !== "about-us" && page.slug !== "blog")
                    : [
                        { slug: "contact-us", title: "Contact Us" },
                        { slug: "returns-policy", title: "Returns Policy" },
                        { slug: "terms-conditions", title: "Terms & Conditions" },
                        { slug: "privacy-policy", title: "Privacy Policy" },
                      ]
                  ).map((page) => (
                    <li key={page.slug}>
                      <Link to={`/pages/${page.slug}`} className="hover:text-foreground">{page.title}</Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-3">Follow Us</h4>
                <div className="flex flex-col gap-2">
                  {settings?.socialLinks && Array.isArray(settings.socialLinks) && settings.socialLinks.length > 0 ? (
                    settings.socialLinks.map((link, index) => (
                      <a
                        key={index}
                        href={link.url || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        {link.name}
                      </a>
                    ))
                  ) : (
                    <>
                      <a href="#" className="text-muted-foreground hover:text-foreground">Instagram</a>
                      <a href="#" className="text-muted-foreground hover:text-foreground">Facebook</a>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t text-center text-sm text-muted-foreground py-1">
            © 2026 {settings?.siteTitle || "Saree Elegance"}. All rights reserved By Speshway Solutions.
          </div>
        </div>
      </footer>
      )}

      {/* Floating WhatsApp Button - Only for non-admin users */}
      {settings?.whatsappNumber && settings.whatsappNumber.trim() && role !== "admin" && !location.pathname.startsWith("/admin") && (
        <a
          href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50 hover:opacity-80 transition-opacity duration-200"
          aria-label="Chat on WhatsApp"
        >
          <img src="/images/whatsapp-icon.png?v=3" alt="WhatsApp" className="h-10 w-10 md:h-12 md:w-12 object-contain drop-shadow-lg" />
        </a>
      )}
    </div>
  );
};

export default Layout;
