import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Product } from "@/types/product";
import { authFetch, getRole, getToken, apiBase } from "@/lib/auth";
import { Plus, Trash2 } from "lucide-react";

const AdminProducts = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(getRole());
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  // All hooks must be called before any conditional returns
  const searchParam = new URLSearchParams(location.search).get("query") || "";
  const [searchTerm, setSearchTerm] = useState(searchParam);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSub, setSelectedSub] = useState<string | null>(null);
  const [localSearch, setLocalSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ price: string; stock: string; discount: string }>({ price: "", stock: "", discount: "" });
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editSubcategory, setEditSubcategory] = useState<string>("");
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editOriginalPrice, setEditOriginalPrice] = useState<string>("");
  const [editSaveAmount, setEditSaveAmount] = useState<string>("");
  const [editIsSale, setEditIsSale] = useState<boolean>(false);
  const [editIsBestseller, setEditIsBestseller] = useState<boolean>(false);
  const [productToDelete, setProductToDelete] = useState<{ id: string; name: string } | null>(null);
  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const res = await authFetch("/api/products");
      return res.json();
    },
  });

  const { data: categoriesData = [] } = useQuery<string[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/categories`);
      return res.json();
    },
  });

  const { data: manageSubcats = [] } = useQuery<string[]>({
    queryKey: ["subcategories", selectedCategory],
    queryFn: async () => {
      if (!selectedCategory) return [];
      const res = await fetch(`${apiBase}/api/subcategories?category=${encodeURIComponent(selectedCategory)}`);
      return res.json();
    },
    enabled: !!selectedCategory,
  });

  const { data: allSubcatsMap = {} } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-all-map"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/subcategories`);
      return res.json();
    },
    enabled: !!editingId,
  });

  const { data: editSubcats = [] } = useQuery<string[]>({
    queryKey: ["subcategories", "edit", editCategory],
    queryFn: async () => {
      if (!editCategory) return [];
      const res = await fetch(`${apiBase}/api/subcategories?category=${encodeURIComponent(editCategory)}`);
      return res.json();
    },
    enabled: !!editingId && !!editCategory,
  });

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = !q
      ? products
      : products.filter((p) => [p.name, p.brand, p.category].some((v) => (v || "").toLowerCase().includes(q)));
    const cat = selectedCategory?.toLowerCase();
    const afterCat = cat
      ? base.filter((p) => (p.category || "").toLowerCase().includes(cat))
      : base;
    const afterSub = selectedCategory && selectedSub
      ? afterCat.filter((p) => (p.category || "").toLowerCase() === selectedSub.toLowerCase())
      : afterCat;
    const loc = localSearch.trim().toLowerCase();
    return loc && cat
      ? afterSub.filter((p) => (p.name || "").toLowerCase().includes(loc))
      : afterSub;
  }, [products, searchTerm, selectedCategory, selectedSub, localSearch]);

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<Product> }) => {
      const res = await authFetch(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.refetchQueries({ queryKey: ["admin-products"] });
      qc.refetchQueries({ queryKey: ["products"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.refetchQueries({ queryKey: ["admin-products"] });
      qc.refetchQueries({ queryKey: ["products"] });
    },
  });

  const catCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    (categoriesData || []).forEach((c) => {
      const lc = c.toLowerCase();
      counts[c] = (products || []).filter((p) => (p.category || "").toLowerCase().includes(lc)).length;
    });
    return counts;
  }, [products, categoriesData]);

  const subCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    (manageSubcats || []).forEach((s) => {
      const lc = s.toLowerCase();
      counts[s] = (products || []).filter((p) => (p.category || "").toLowerCase() === lc).length;
    });
    if (selectedCategory) {
      counts["__ALL__"] = (catCounts[selectedCategory] ?? 0);
    }
    return counts;
  }, [products, manageSubcats, selectedCategory, catCounts]);

  useEffect(() => {
    setSelectedSub(null);
  }, [selectedCategory]);

  useEffect(() => {
    if (!editingId || !editCategory) return;
    const cats = categoriesData || [];
    const map = allSubcatsMap || {};
    if (cats.includes(editCategory)) return;
    for (const [parent, subs] of Object.entries(map)) {
      if (Array.isArray(subs) && subs.includes(editCategory)) {
        setEditCategory(parent);
        setEditSubcategory(editCategory);
        return;
      }
    }
  }, [editingId, editCategory, categoriesData, allSubcatsMap]);


  useEffect(() => {
    const checkAuth = async () => {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }
      
      // Check localStorage first - if admin, allow immediately
      const currentRole = getRole();
      if (currentRole === "admin") {
        setIsAuthorized(true);
        setIsChecking(false);
      }
      
      // Verify with backend in background
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const backendRole = data.role || data.user?.role || null;
          if (backendRole && backendRole !== "undefined") {
            localStorage.setItem("auth_role", backendRole);
            setRole(backendRole);
            if (backendRole === "admin") {
              setIsAuthorized(true);
            } else {
              navigate("/login");
            }
          }
        }
        setIsChecking(false);
      } catch (e) {
        // If API fails but we have admin in localStorage, allow access
        if (currentRole === "admin") {
          setIsAuthorized(true);
        }
        setIsChecking(false);
      }
    };
    
    checkAuth();
  }, [navigate]);

  // Check authorization
  const currentRole = getRole();
  const hasToken = getToken();
  const isAdmin = currentRole === "admin" || isAuthorized;
  
  // Show loading while checking (only if we don't have admin role)
  if (isChecking && !isAdmin) {
    return (
      <div className="container px-4 py-16 text-center">
        <p>Verifying admin access...</p>
      </div>
    );
  }
  
  if (!hasToken) {
    return (
      <div className="container px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Not Authenticated</h1>
        <p>Please log in to access the admin panel.</p>
        <Button onClick={() => navigate("/login")}>Go to Login</Button>
      </div>
    );
  }
  
  if (!isAdmin) {
    return (
      <div className="container px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p>You need admin privileges to access this page.</p>
        <p className="text-sm text-muted-foreground">Current role: {currentRole || "none"}</p>
        <Button onClick={() => navigate("/account")}>Go to Account</Button>
      </div>
    );
  }
  
  // If we get here, user is authorized - render admin products

  return (
    <>
      <AlertDialog open={productToDelete !== null} onOpenChange={(open) => !open && setProductToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete product?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{productToDelete?.name}&quot;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (productToDelete) {
                  deleteMutation.mutate(productToDelete.id);
                  setProductToDelete(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div className="container px-4 py-8">
      <div className="flex items-center justify-between mb-6 gap-4">
        <h1 className="font-serif text-3xl md:text-4xl font-bold">Manage Products</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/admin")}>
            Back to Admin
          </Button>
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") navigate(`/admin/products?query=${encodeURIComponent(searchTerm)}`);
            }}
            placeholder="Search Products"
            className="w-[220px] md:w-[260px]"
          />
          <Button onClick={() => navigate(`/admin/products?query=${encodeURIComponent(searchTerm)}`)}>Search</Button>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-lg md:text-xl font-semibold mb-3">Categories</h2>
        <div className="md:hidden -mx-4 px-4 overflow-x-auto snap-x snap-mandatory">
          <div className="flex gap-2">
            <button onClick={() => setSelectedCategory(null)} className={`group snap-start rounded-lg border px-3 py-2 ${selectedCategory === null ? "bg-accent/10" : "bg-card"}`}>
              <div className="text-sm font-semibold">All [{products.length}]</div>
            </button>
            {(categoriesData || []).map((c) => (
              <button key={c} onClick={() => setSelectedCategory(c)} className={`group snap-start rounded-lg border px-3 py-2 ${selectedCategory?.toLowerCase() === c.toLowerCase() ? "bg-primary/10 ring-1 ring-primary" : "bg-card"}`}>
                <div className="text-sm font-semibold">
                  {c} [{catCounts[c] ?? 0}]
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="hidden md:flex flex-wrap gap-2">
          <button onClick={() => setSelectedCategory(null)} className={`rounded-lg border px-3 py-2 ${selectedCategory === null ? "bg-accent/10" : "bg-card"}`}>
            <div className="text-sm font-semibold">All [{products.length}]</div>
          </button>
          {(categoriesData || []).map((c) => (
            <button key={c} onClick={() => setSelectedCategory(c)} className={`rounded-lg border px-3 py-2 ${selectedCategory?.toLowerCase() === c.toLowerCase() ? "bg-primary/10 ring-1 ring-primary" : "bg-card"}`}>
              <div className="text-sm font-semibold truncate">{c} [{catCounts[c] ?? 0}]</div>
            </button>
          ))}
        </div>
      </section>

      {selectedCategory && (manageSubcats || []).length > 0 && (
        <div className="bg-card rounded-lg p-4 mb-6">
          <h3 className="text-sm font-semibold mb-2">Subcategories</h3>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSelectedSub(null)} className={`rounded-lg border px-3 py-2 ${selectedSub === null ? "bg-accent/10" : "bg-card"}`}>
              <div className="text-sm font-semibold">All [{subCounts["__ALL__"] ?? 0}]</div>
            </button>
            {(manageSubcats || []).map((s) => (
              <button key={s} onClick={() => setSelectedSub(s)} className={`rounded-lg border px-3 py-2 ${selectedSub?.toLowerCase() === s.toLowerCase() ? "bg-primary/10 ring-1 ring-primary" : "bg-card"}`}>
                <div className="text-sm font-semibold truncate">{s} [{subCounts[s] ?? 0}]</div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-card rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="text-sm text-muted-foreground">
            <span className="font-medium">Add</span>
            <span className="mx-2">›</span>
            <span>{selectedCategory ?? "All"}</span>
            <span className="mx-2">›</span>
            <span>{(manageSubcats || []).length > 0 ? (selectedSub || "All") : "-"}</span>
            <span className="mx-2">›</span>
            <span>{localSearch ? localSearch : "All Products"}</span>
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={selectedCategory ? `Search In ${selectedSub || selectedCategory}` : "Select A Category To Search"}
              className="w-[240px]"
              disabled={!selectedCategory}
            />
            <Button variant="outline" disabled={!selectedCategory} onClick={() => setLocalSearch(localSearch.trim())}>Search</Button>
          </div>
        </div>
        <div className="space-y-4">
          {filtered.map((p: Product) => (
            <div key={p.id} className="border rounded-lg p-4 relative">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <img src={(p.images?.[0] && !String(p.images?.[0]).startsWith("blob:")) ? p.images![0] : "/placeholder.svg"} alt={p.name} className="w-20 h-20 rounded-md object-cover border" />
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <div className="flex gap-2 flex-wrap">
                      <Badge variant="outline">₹{p.price}</Badge>
                      <Badge variant="secondary">{p.stock} in stock</Badge>
                      {p.discount && <Badge>{p.discount}% OFF</Badge>}
                      {p.isSale && <Badge variant="destructive">Sale</Badge>}
                      {p.isBestseller && <Badge className="bg-yellow-500 text-white">Bestseller</Badge>}
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute top-3 right-3 flex gap-2">
                <Button
                  size="icon"
                  variant="outline"
                  className={`h-8 w-8 rounded-full transition-transform duration-200 ${editingId === p.id ? "rotate-45" : ""}`}
                  onClick={() => {
                    if (editingId === p.id) {
                      setEditingId(null);
                    } else {
                      setEditingId(p.id);
                      setEdit({ price: String(p.price), stock: String(p.stock), discount: String(p.discount ?? "") });
                      setEditName(p.name);
                      setEditCategory(p.category);
                      setEditSubcategory("");
                      setEditImages((p.images || []).filter((u) => typeof u === "string" && u && !String(u).startsWith("blob:")));
                      setEditOriginalPrice(p.originalPrice ? String(p.originalPrice) : "");
                      setEditSaveAmount(p.saveAmount ? String(p.saveAmount) : "");
                      setEditIsSale(p.isSale || false);
                      setEditIsBestseller(p.isBestseller || false);
                    }
                  }}
                  title={editingId === p.id ? "Close" : "Edit product"}
                >
                  <Plus className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="destructive"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setProductToDelete({ id: p.id, name: p.name || "this product" })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {editingId === p.id && (
                <div className="mt-4 grid sm:grid-cols-3 gap-4">
                  <div>
                    <Label>Price</Label>
                    <Input type="number" className="input-no-spinner" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} />
                  </div>
                  <div>
                    <Label>Stock</Label>
                    <Input type="number" className="input-no-spinner" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} />
                  </div>
                  <div>
                    <Label>Discount (%)</Label>
                    <Input type="number" className="input-no-spinner" value={edit.discount} onChange={(e) => setEdit({ ...edit, discount: e.target.value })} />
                  </div>
                  <div>
                    <Label>Cutoff</Label>
                    <Input type="number" className="input-no-spinner" value={editOriginalPrice} onChange={(e) => setEditOriginalPrice(e.target.value)} />
                  </div>
                  <div>
                    <Label>Save Amount</Label>
                    <Input type="number" className="input-no-spinner" value={editSaveAmount} onChange={(e) => setEditSaveAmount(e.target.value)} />
                  </div>
                  <div>
                    <Label>Name</Label>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-6">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-is-sale"
                        checked={editIsSale}
                        onCheckedChange={(checked) => setEditIsSale(checked === true)}
                      />
                      <Label htmlFor="edit-is-sale" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        Sale
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-is-bestseller"
                        checked={editIsBestseller}
                        onCheckedChange={(checked) => setEditIsBestseller(checked === true)}
                      />
                      <Label htmlFor="edit-is-bestseller" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                        Bestseller
                      </Label>
                    </div>
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-3">
                    {editOriginalPrice && (
                      <span className="text-muted-foreground line-through">₹{Number(editOriginalPrice).toLocaleString()}</span>
                    )}
                    {editSaveAmount && (
                      <Badge variant="secondary">Save ₹{Number(editSaveAmount).toLocaleString()}</Badge>
                    )}
                  </div>
                  
                  <div>
                    <Label>Category</Label>
                    <Select value={editCategory} onValueChange={(v) => { setEditCategory(v); setEditSubcategory(""); }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {(categoriesData || []).map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  {editCategory && (editSubcats || []).length > 0 && (
                    <div className="mt-2">
                      <Label>Subcategory</Label>
                      <Select value={editSubcategory} onValueChange={setEditSubcategory}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select Subcategory" />
                        </SelectTrigger>
                        <SelectContent>
                          {(editSubcats || []).map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  </div>
                  <div className="sm:col-span-3">
                    <div className="flex items-center justify-between">
                      <Label>Images</Label>
                      <div className="flex gap-2">
                        <input id={`add-images-${p.id}`} type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
                          const list = Array.from(e.target.files || []);
                          if (!list.length) return;
                          const fd = new FormData();
                          list.forEach((f) => fd.append("files", f));
                          const res = await authFetch("/api/upload", { method: "POST", body: fd });
                          const data = await res.json();
                          const urls = data.urls || [];
                          setEditImages((imgs) => [...imgs, ...urls]);
                          const el = document.getElementById(`add-images-${p.id}`) as HTMLInputElement | null;
                          if (el) el.value = "";
                        }} />
                        <Button variant="secondary" onClick={() => (document.getElementById(`add-images-${p.id}`) as HTMLInputElement | null)?.click()}>Add Images</Button>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 sm:grid-cols-5 gap-3">
                      {editImages.map((src, idx) => (
                        <div key={src + String(idx)} className="relative">
                          <img src={src || "/placeholder.svg"} alt="img" className="w-full h-24 rounded-md object-cover border" />
                          <Button size="sm" variant="destructive" className="absolute top-1 right-1 h-7" onClick={() => setEditImages((arr) => arr.filter((_, i) => i !== idx))}>Remove</Button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-3 flex gap-2">
                    <Button
                      onClick={() => {
                        updateMutation.mutate({
                          id: p.id,
                          payload: {
                            price: Number(edit.price),
                            stock: Number(edit.stock),
                            discount: edit.discount ? Number(edit.discount) : undefined,
                            name: editName,
                            category: (editSubcats || []).length > 0 && editSubcategory ? editSubcategory : editCategory,
                            images: editImages,
                            originalPrice: editOriginalPrice ? Number(editOriginalPrice) : undefined,
                            saveAmount: editSaveAmount ? Number(editSaveAmount) : undefined,
                            isSale: editIsSale,
                            isBestseller: editIsBestseller,
                          },
                        });
                        setEditingId(null);
                      }}
                    >
                      Save Changes
                    </Button>
                    <Button variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
    </>
  );
};

export default AdminProducts;