import { useEffect, useMemo, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { Product } from "@/types/product";
import { authFetch, getRole, getToken, apiBase } from "@/lib/auth";
import { Plus, Trash2, ImagePlus, Pencil } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";

/** ~10% wider than 3:4, ~5% taller. */
const PRODUCT_IMAGE_ASPECT = (3 * 1.1) / 4 / 1.05; // ~0.786 (33/42)

const createProductImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (e) => reject(e));
    image.src = url;
  });

/** Infer parent category when product has only subcategory stored in category field (legacy). */
function inferParentFromSubcategory(
  categoryValue: string,
  subcatsMap: Record<string, string[]>
): string | null {
  if (!categoryValue || !subcatsMap) return null;
  const lc = categoryValue.toLowerCase();
  for (const [parent, subs] of Object.entries(subcatsMap)) {
    if (Array.isArray(subs) && subs.some((s) => (s || "").toLowerCase() === lc)) return parent;
  }
  return null;
}

/** Product belongs to parent: has parentCategory match, or category is parent, or category is a sub of parent (legacy). */
function productBelongsToParent(
  p: Product,
  parent: string,
  subcatsMap: Record<string, string[]>
): boolean {
  const pl = (p.parentCategory || p.category || "").toLowerCase();
  const par = parent.toLowerCase();
  if (pl === par) return true;
  if (p.parentCategory) return (p.parentCategory || "").toLowerCase() === par;
  const inferred = inferParentFromSubcategory(p.category, subcatsMap);
  return inferred !== null && inferred.toLowerCase() === par;
}

/** Product belongs to this subcategory under this parent. */
function productBelongsToSub(
  p: Product,
  parent: string,
  sub: string,
  subcatsMap: Record<string, string[]>
): boolean {
  const subLc = sub.toLowerCase();
  if (p.parentCategory && (p.parentCategory || "").toLowerCase() === parent.toLowerCase()) {
    return (p.category || "").toLowerCase() === subLc;
  }
  if (!p.parentCategory && (p.category || "").toLowerCase() === subLc) {
    const inferred = inferParentFromSubcategory(p.category, subcatsMap);
    return inferred !== null && inferred.toLowerCase() === parent.toLowerCase();
  }
  return false;
}

const getProductCroppedImg = async (imageSrc: string, pixelCrop: Area): Promise<Blob> => {
  const image = await createProductImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2d context");
  const srcW = image.naturalWidth;
  const srcH = image.naturalHeight;
  const sx = Math.max(0, Math.min(Math.round(pixelCrop.x), srcW - 1));
  const sy = Math.max(0, Math.min(Math.round(pixelCrop.y), srcH - 1));
  const sWidth = Math.max(1, Math.min(Math.round(pixelCrop.width), srcW - sx));
  const sHeight = Math.max(1, Math.min(Math.round(pixelCrop.height), srcH - sy));
  canvas.width = sWidth;
  canvas.height = sHeight;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Failed to create blob"))), "image/jpeg", 0.95);
  });
};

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
  const [promoFilter, setPromoFilter] = useState<"all" | "sale" | "bestsellers" | "sale-bestsellers">("all");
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
  const [editDescription, setEditDescription] = useState<string>("");
  const [editDetails, setEditDetails] = useState<string>("");
  const [editCare, setEditCare] = useState<string>("");
  const [editingProductName, setEditingProductName] = useState<string | null>(null);
  const [editingProductNameValue, setEditingProductNameValue] = useState<string>("");
  const [editCropImage, setEditCropImage] = useState<string | null>(null);
  const [editCropProductId, setEditCropProductId] = useState<string | null>(null);
  const [editCropIndex, setEditCropIndex] = useState<number>(0);
  const [editCrop, setEditCrop] = useState({ x: 0, y: 0 });
  const [editCropZoom, setEditCropZoom] = useState(1);
  const [editCroppedAreaPixels, setEditCroppedAreaPixels] = useState<Area | null>(null);

  const onEditCropComplete = useCallback((_: Area, pixels: Area) => {
    setEditCroppedAreaPixels(pixels);
  }, []);

  const handleEditCropApply = useCallback(async () => {
    if (!editCropImage || !editCroppedAreaPixels || editCropProductId == null) return;
    try {
      const blob = await getProductCroppedImg(editCropImage, editCroppedAreaPixels);
      const fd = new FormData();
      fd.append("files", blob, `product-${Date.now()}.jpg`);
      const res = await authFetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      const url = (data.urls || [])[0];
      if (url && editingId === editCropProductId) {
        setEditImages((imgs) => {
          const next = [...imgs];
          while (next.length <= editCropIndex) next.push("");
          next[editCropIndex] = url;
          return next;
        });
        toast.success("Image cropped and uploaded.");
      }
      if (editCropImage.startsWith("blob:")) URL.revokeObjectURL(editCropImage);
      setEditCropImage(null);
      setEditCropProductId(null);
      setEditCroppedAreaPixels(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to crop or upload image");
    }
  }, [editCropImage, editCroppedAreaPixels, editCropProductId, editCropIndex, editingId]);

  const handleEditCropCancel = useCallback(() => {
    if (editCropImage?.startsWith("blob:")) URL.revokeObjectURL(editCropImage);
    setEditCropImage(null);
    setEditCropProductId(null);
    setEditCroppedAreaPixels(null);
  }, [editCropImage]);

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
      : products.filter((p) => [p.name, p.brand, p.category, p.parentCategory].some((v) => (v || "").toLowerCase().includes(q)));
    const cat = selectedCategory;
    const map = allSubcatsMap || {};
    const afterCat = cat
      ? base.filter((p) => productBelongsToParent(p, cat, map))
      : base;
    const afterSub = selectedCategory && selectedSub
      ? afterCat.filter((p) => productBelongsToSub(p, selectedCategory, selectedSub, map))
      : afterCat;
    const afterPromo =
      promoFilter === "sale"
        ? afterSub.filter((p) => p.isSale === true)
        : promoFilter === "bestsellers"
          ? afterSub.filter((p) => p.isBestseller === true)
          : promoFilter === "sale-bestsellers"
            ? afterSub.filter((p) => p.isSale === true || p.isBestseller === true)
            : afterSub;
    const loc = localSearch.trim().toLowerCase();
    return loc && cat
      ? afterPromo.filter((p) => (p.name || "").toLowerCase().includes(loc))
      : afterPromo;
  }, [products, searchTerm, selectedCategory, selectedSub, promoFilter, localSearch, allSubcatsMap]);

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
    const map = allSubcatsMap || {};
    (categoriesData || []).forEach((c) => {
      counts[c] = (products || []).filter((p) => productBelongsToParent(p, c, map)).length;
    });
    return counts;
  }, [products, categoriesData, allSubcatsMap]);

  const subCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const map = allSubcatsMap || {};
    (manageSubcats || []).forEach((s) => {
      counts[s] = (products || []).filter((p) => productBelongsToSub(p, selectedCategory || "", s, map)).length;
    });
    if (selectedCategory) {
      counts["__ALL__"] = (catCounts[selectedCategory] ?? 0);
    }
    return counts;
  }, [products, manageSubcats, selectedCategory, catCounts, allSubcatsMap]);

  const promoCounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = !q ? products : products.filter((p) => [p.name, p.brand, p.category, p.parentCategory].some((v) => (v || "").toLowerCase().includes(q)));
    const map = allSubcatsMap || {};
    const afterCat = selectedCategory ? base.filter((p) => productBelongsToParent(p, selectedCategory, map)) : base;
    const afterSub = selectedCategory && selectedSub ? afterCat.filter((p) => productBelongsToSub(p, selectedCategory, selectedSub, map)) : afterCat;
    const loc = localSearch.trim().toLowerCase();
    const list = loc && selectedCategory ? afterSub.filter((p) => (p.name || "").toLowerCase().includes(loc)) : afterSub;
    return {
      all: list.length,
      sale: list.filter((p) => p.isSale === true).length,
      bestsellers: list.filter((p) => p.isBestseller === true).length,
      "sale-bestsellers": list.filter((p) => p.isSale === true || p.isBestseller === true).length,
    };
  }, [products, searchTerm, selectedCategory, selectedSub, localSearch, allSubcatsMap]);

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

      <Dialog open={editCropImage !== null} onOpenChange={(open) => !open && handleEditCropCancel()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop image (portrait, ~3.3:4)</DialogTitle>
            <DialogDescription>Adjust the crop to fit the full product in frame — no excessive zoom. Grid lines are hidden.</DialogDescription>
          </DialogHeader>
          <div className="relative h-[320px] w-full rounded-md overflow-hidden bg-muted/30">
            {editCropImage && (
              <Cropper
                image={editCropImage}
                crop={editCrop}
                zoom={editCropZoom}
                aspect={PRODUCT_IMAGE_ASPECT}
                onCropChange={setEditCrop}
                onZoomChange={setEditCropZoom}
                onCropComplete={onEditCropComplete}
                showGrid={false}
              />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={handleEditCropCancel}>Cancel</Button>
            <Button onClick={handleEditCropApply}>Apply crop</Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="container px-4 py-8">
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-serif text-2xl md:text-4xl font-bold">Manage Products</h1>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => navigate("/admin")}>
            Back to Admin
          </Button>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") navigate(`/admin/products?query=${encodeURIComponent(searchTerm)}`);
            }}
            placeholder="Search Products"
            className="w-full sm:w-[220px] md:w-[260px]"
          />
          <Button className="sm:shrink-0" onClick={() => navigate(`/admin/products?query=${encodeURIComponent(searchTerm)}`)}>Search</Button>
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
        <div className="flex flex-col gap-4 mb-4">
          <div className="text-sm text-muted-foreground break-words">
            <span className="font-medium">Add</span>
            <span className="mx-2">›</span>
            <span>{selectedCategory ?? "All"}</span>
            <span className="mx-2">›</span>
            <span>{(manageSubcats || []).length > 0 ? (selectedSub || "All") : "-"}</span>
            <span className="mx-2">›</span>
            <span>{localSearch ? localSearch : "All Products"}</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:flex-wrap">
            <Select value={promoFilter} onValueChange={(v) => setPromoFilter(v as typeof promoFilter)}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter by promotion" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All [{promoCounts.all}]</SelectItem>
                <SelectItem value="sale">Sale [{promoCounts.sale}]</SelectItem>
                <SelectItem value="bestsellers">Bestsellers [{promoCounts.bestsellers}]</SelectItem>
                <SelectItem value="sale-bestsellers">Sale & Bestsellers [{promoCounts["sale-bestsellers"]}]</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={selectedCategory ? `Search In ${selectedSub || selectedCategory}` : "Select A Category To Search"}
              className="w-full sm:w-[240px]"
              disabled={!selectedCategory}
            />
            <Button variant="outline" className="sm:shrink-0" disabled={!selectedCategory} onClick={() => setLocalSearch(localSearch.trim())}>Search</Button>
          </div>
        </div>
        <div className="space-y-4">
          {filtered.map((p: Product) => (
            <div key={p.id} className="border rounded-lg p-4 relative">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 pr-16 sm:pr-20">
                <div className="flex items-start gap-3 sm:gap-4 shrink-0">
                  <img src={(p.images?.[0] && !String(p.images?.[0]).startsWith("blob:")) ? p.images![0] : "/placeholder.svg"} alt={p.name} className="w-16 h-16 sm:w-20 sm:h-20 rounded-md object-cover border" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {editingProductName === p.id ? (
                        <div className="flex items-center gap-2 flex-wrap w-full max-w-sm">
                          <Input 
                            value={editingProductNameValue} 
                            onChange={(e) => setEditingProductNameValue(e.target.value.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50))} 
                            className="h-8 min-w-0 flex-1" 
                            maxLength={50}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const v = editingProductNameValue.trim();
                                if (!v || v === p.name) { 
                                  setEditingProductName(null); 
                                  return; 
                                }
                                updateMutation.mutate({
                                  id: p.id,
                                  payload: {
                                    name: v,
                                    price: Number(p.price),
                                    stock: Number(p.stock),
                                    discount: p.discount ? Number(p.discount) : undefined,
                                    category: p.category,
                                    images: (p.images || []).filter((u) => typeof u === "string" && u && !String(u).startsWith("blob:")),
                                    originalPrice: p.originalPrice ? Number(p.originalPrice) : undefined,
                                    saveAmount: p.saveAmount ? Number(p.saveAmount) : undefined,
                                    isSale: p.isSale || false,
                                    isBestseller: p.isBestseller || false,
                                  },
                                }, {
                                  onSuccess: () => {
                                    toast.success("Product name updated");
                                    setEditingProductName(null);
                                  },
                                  onError: () => {
                                    toast.error("Failed to update product name");
                                  }
                                });
                              } else if (e.key === "Escape") {
                                setEditingProductName(null);
                              }
                            }}
                            autoFocus
                          />
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const v = editingProductNameValue.trim();
                              if (!v || v === p.name) { 
                                setEditingProductName(null); 
                                return; 
                              }
                              updateMutation.mutate({
                                id: p.id,
                                payload: {
                                  name: v,
                                  price: Number(p.price),
                                  stock: Number(p.stock),
                                  discount: p.discount ? Number(p.discount) : undefined,
                                  category: p.category,
                                  images: (p.images || []).filter((u) => typeof u === "string" && u && !String(u).startsWith("blob:")),
                                  originalPrice: p.originalPrice ? Number(p.originalPrice) : undefined,
                                  saveAmount: p.saveAmount ? Number(p.saveAmount) : undefined,
                                  isSale: p.isSale || false,
                                  isBestseller: p.isBestseller || false,
                                },
                              }, {
                                onSuccess: () => {
                                  toast.success("Product name updated");
                                  setEditingProductName(null);
                                },
                                onError: () => {
                                  toast.error("Failed to update product name");
                                }
                              });
                            }}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditingProductName(null);
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <>
                          <p className="font-semibold">{p.name}</p>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditingProductName(p.id);
                              setEditingProductNameValue(p.name);
                            }}
                            title="Edit product name"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mt-1">
                      <Badge variant="outline" className="text-xs">₹{p.price}</Badge>
                      <Badge variant="secondary" className="text-xs">{p.stock} in stock</Badge>
                      {p.discount && <Badge className="text-xs">{p.discount}% OFF</Badge>}
                      {p.originalPrice && (
                        <span className="text-muted-foreground line-through text-xs sm:text-sm">₹{Number(p.originalPrice).toLocaleString()}</span>
                      )}
                      {p.saveAmount && (
                        <Badge className="text-xs bg-yellow-500 text-yellow-900 hover:bg-yellow-500">Save ₹{Number(p.saveAmount).toLocaleString()}</Badge>
                      )}
                      {p.isSale && <Badge variant="destructive" className="text-xs">Sale</Badge>}
                      {p.isBestseller && <Badge className="text-xs bg-yellow-500 text-white">Bestseller</Badge>}
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex gap-1.5 sm:gap-2">
                <Button
                  size="icon"
                  variant="outline"
                  className={`h-7 w-7 sm:h-8 sm:w-8 rounded-full transition-transform duration-200 ${editingId === p.id ? "rotate-45" : ""}`}
                  onClick={() => {
                    if (editingId === p.id) {
                      setEditingId(null);
                    } else {
                      setEditingId(p.id);
                      setEdit({ price: String(p.price), stock: String(p.stock), discount: String(p.discount ?? "") });
                      setEditName(p.name);
                      setEditCategory(p.parentCategory || p.category);
                      setEditSubcategory(p.parentCategory ? p.category : "");
                      setEditImages((p.images || []).filter((u) => typeof u === "string" && u && !String(u).startsWith("blob:")));
                      setEditOriginalPrice(p.originalPrice ? String(p.originalPrice) : "");
                      setEditSaveAmount(p.saveAmount ? String(p.saveAmount) : "");
                      setEditIsSale(p.isSale || false);
                      setEditIsBestseller(p.isBestseller || false);
                      setEditDescription((p as any).description || "");
                      setEditDetails((p as any).details || "");
                      setEditCare((p as any).care || "");
                    }
                  }}
                  title={editingId === p.id ? "Close" : "Edit product"}
                >
                  <Plus className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="destructive"
                  className="h-7 w-7 sm:h-8 sm:w-8 rounded-full"
                  onClick={() => setProductToDelete({ id: p.id, name: p.name || "this product" })}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {editingId === p.id && (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="flex-1 min-w-[120px]">
                      <Label className="text-xs block mb-1">Price</Label>
                      <Input 
                        type="text"
                        inputMode="numeric"
                        className="input-no-spinner h-8 text-sm" 
                        value={edit.price ? Number(edit.price).toLocaleString() : ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 8);
                          setEdit({ ...edit, price: raw });
                        }}
                        onBlur={() => {
                          if (edit.price && Number(edit.price) < 1000) {
                            toast.error("Price must be at least ₹1000");
                          }
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                    </div>
                    <div className="flex-1 min-w-[100px]">
                      <Label className="text-xs block mb-1">Stock</Label>
                      <Input 
                        type="text"
                        inputMode="numeric"
                        className="input-no-spinner h-8 text-sm" 
                        value={edit.stock} 
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "").slice(0, 5);
                          setEdit({ ...edit, stock: raw });
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                    </div>
                    <div className="flex-1 min-w-[110px]">
                      <Label className="text-xs block mb-1">Discount (%)</Label>
                      <Input 
                        type="text"
                        inputMode="numeric"
                        className="input-no-spinner h-8 text-sm" 
                        value={edit.discount} 
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
                          const num = raw === "" ? "" : Math.min(Number(raw), 99).toString();
                          setEdit({ ...edit, discount: num });
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                    </div>
                    <div className="flex-1 min-w-[120px]">
                      <Label className="text-xs block mb-1">Cutoff</Label>
                      <Input 
                        type="text"
                        inputMode="numeric"
                        className="input-no-spinner h-8 text-sm" 
                        value={editOriginalPrice} 
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "").slice(0, 7);
                          setEditOriginalPrice(raw);
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                    </div>
                    <div className="flex-1 min-w-[120px]">
                      <Label className="text-xs block mb-1">Save Amount</Label>
                      <Input 
                        type="text"
                        inputMode="numeric"
                        className="input-no-spinner h-8 text-sm" 
                        value={editSaveAmount ? Number(editSaveAmount).toLocaleString() : ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 7);
                          setEditSaveAmount(raw);
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                      />
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <Label className="text-xs block mb-1">Name</Label>
                      <Input 
                        value={editName} 
                        onChange={(e) => setEditName(e.target.value.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50))} 
                        className="h-8 text-sm" 
                        maxLength={50}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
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
                  
                  <div className="flex flex-wrap gap-4 items-start">
                    <div className="flex-1 min-w-[200px] max-w-md">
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
                    </div>
                    {editCategory && (editSubcats || []).length > 0 && (
                      <div className="flex-1 min-w-[200px] max-w-md">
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
                  
                  {/* Description, Details, and Care Instructions */}
                  <div className="space-y-4">
                    <div>
                      <Label>Description</Label>
                      <Textarea
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Enter product description..."
                        className="min-h-[100px]"
                      />
                    </div>
                    <div>
                      <Label>Details</Label>
                      <Textarea
                        value={editDetails}
                        onChange={(e) => setEditDetails(e.target.value)}
                        placeholder="Enter product details (e.g., Size & Fit, Measurements, etc.)..."
                        className="min-h-[100px]"
                      />
                    </div>
                    <div>
                      <Label>Care Instructions</Label>
                      <Textarea
                        value={editCare}
                        onChange={(e) => setEditCare(e.target.value)}
                        placeholder="Enter care instructions..."
                        className="min-h-[100px]"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <Label>Images</Label>
                        <span className="text-xs text-muted-foreground">({editImages.filter(Boolean).length}/6 - 1 main + 5 additional)</span>
                      </div>
                      <span className="text-xs text-muted-foreground">Ideal ratio: <strong>~3.3:4 (portrait)</strong> — crop tool opens when you select an image.</span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {[0, 1, 2, 3, 4, 5].map((idx) => {
                        const imageUrl = editImages[idx] || null;
                        const isMain = idx === 0;
                        return (
                          <div key={idx} className="relative">
                            <input
                              id={`image-${p.id}-${idx}`}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setEditCropProductId(p.id);
                                setEditCropIndex(idx);
                                setEditCropImage(URL.createObjectURL(file));
                                setEditCrop({ x: 0, y: 0 });
                                setEditCropZoom(1);
                                setEditCroppedAreaPixels(null);
                                const el = document.getElementById(`image-${p.id}-${idx}`) as HTMLInputElement | null;
                                if (el) el.value = "";
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const el = document.getElementById(`image-${p.id}-${idx}`) as HTMLInputElement | null;
                                el?.click();
                              }}
                              className="relative w-full aspect-[33/42] rounded-md overflow-hidden border-2 bg-background flex flex-col items-center justify-center hover:border-primary transition-colors"
                            >
                              {imageUrl ? (
                                <>
                                  <img src={imageUrl} alt={isMain ? "Main Image" : `Image ${idx}`} className="w-full h-full object-cover" />
                                  <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 text-center font-medium">
                                    {isMain ? "Main Image" : `Image ${idx}`}
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="absolute top-1 right-1 h-6 w-6 p-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditImages((arr) => {
                                        const next = [...arr];
                                        next[idx] = "";
                                        return next.filter((_, i) => i !== idx || next[i]);
                                      });
                                    }}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <ImagePlus className="h-6 w-6 text-muted-foreground mb-1" />
                                  <span className="text-xs text-muted-foreground text-center px-1">
                                    {isMain ? "Main Image" : `Image ${idx}`}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => {
                        const maxImages = 6; // 1 main + 5 additional
                        if (editImages.length > maxImages) {
                          toast.error(`Maximum ${maxImages} images allowed (1 main + 5 additional). Please remove ${editImages.length - maxImages} image(s).`);
                          return;
                        }
                        updateMutation.mutate({
                          id: p.id,
                          payload: {
                            price: Number(edit.price),
                            stock: Number(edit.stock),
                            discount: edit.discount ? Number(edit.discount) : undefined,
                            name: editName,
                            category: (editSubcats || []).length > 0 && editSubcategory ? editSubcategory : editCategory,
                            parentCategory: (editSubcats || []).length > 0 && editSubcategory ? editCategory : undefined,
                            images: editImages,
                            originalPrice: editOriginalPrice ? Number(editOriginalPrice) : undefined,
                            saveAmount: editSaveAmount ? Number(editSaveAmount) : undefined,
                            isSale: editIsSale,
                            isBestseller: editIsBestseller,
                            description: editDescription.trim() || undefined,
                            details: editDetails.trim() || undefined,
                            care: editCare.trim() || undefined,
                          },
                        }, {
                          onSuccess: () => {
                            toast.success("Product updated successfully");
                            setEditingId(null);
                          },
                          onError: (error) => {
                            toast.error(error instanceof Error ? error.message : "Failed to update product");
                          }
                        });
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