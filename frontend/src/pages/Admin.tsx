import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import ProductCard from "@/components/ProductCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { authFetch, getRole, getToken, getApiUrl, syncRoleFromBackend } from "@/lib/auth";
 
import type { Product } from "@/types/product";
import { ImagePlus, FileUp } from "lucide-react";
import { Trash, X, Pencil, Plus } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";

/** Ideal aspect ratio: ~10% wider than 3:4, ~5% taller. */
const PRODUCT_IMAGE_ASPECT = (3 * 1.1) / 4 / 1.05; // ~0.786 (33/42)

const createProductImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (e) => reject(e));
    image.src = url;
  });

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

const Admin = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(getRole());
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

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
              // Not admin, redirect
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
  
  // If we get here, user is authorized - render admin panel

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const res = await authFetch("/api/products");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: Partial<Product> & { price: number; stock?: number }) => {
      const res = await authFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Create failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.refetchQueries({ queryKey: ["admin-products"] });
      qc.refetchQueries({ queryKey: ["products"] });
      toast("Product created successfully");
      setForm(initialForm);
      setThumbnailFile(null);
      setFiles([null, null, null, null, null]);
      setSelectedPreviewIndex(0);
      setColorItems([]);
      const mainEl = document.getElementById("main-image-picker") as HTMLInputElement | null;
      if (mainEl) mainEl.value = "";
      [0,1,2,3,4].forEach((i) => {
        const el = document.getElementById(`additional-image-picker-${i}`) as HTMLInputElement | null;
        if (el) el.value = "";
      });
    },
  });

  

  const initialForm = { name: "", price: "", originalPrice: "", saveAmount: "", images: "", stock: "", category: "", discount: "", description: "", details: "", care: "" };
  const [form, setForm] = useState<{ name: string; price: string; originalPrice: string; saveAmount: string; images: string; stock: string; category: string; discount: string; description: string; details: string; care: string }>({
    name: "",
    price: "",
    originalPrice: "",
    saveAmount: "",
    images: "",
    stock: "",
    category: "",
    discount: "",
    description: "",
    details: "",
    care: "",
  });
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [files, setFiles] = useState<(File | null)[]>([null, null, null, null, null]);
  const [cropSlot, setCropSlot] = useState<"main" | number | null>(null);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  
  const [selectedPreviewIndex, setSelectedPreviewIndex] = useState(0);
  const [colorItems, setColorItems] = useState<{ file: File | null; imageUrl?: string; url: string }[]>([]);

  const onProductCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleProductCropApply = useCallback(async () => {
    if (!cropImage || !croppedAreaPixels) return;
    try {
      const blob = await getProductCroppedImg(cropImage, croppedAreaPixels);
      const file = new File([blob], `product-${Date.now()}.jpg`, { type: "image/jpeg" });
      if (cropSlot === "main") {
        setThumbnailFile(file);
      } else if (typeof cropSlot === "number") {
        setFiles((prev) => {
          const next = [...prev];
          next[cropSlot] = file;
          return next;
        });
      }
      if (cropImage.startsWith("blob:")) URL.revokeObjectURL(cropImage);
      setCropImage(null);
      setCropSlot(null);
      setCroppedAreaPixels(null);
      toast.success("Image cropped. You can upload more or create the product.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to crop image");
    }
  }, [cropImage, croppedAreaPixels, cropSlot]);

  const handleProductCropCancel = useCallback(() => {
    if (cropImage?.startsWith("blob:")) URL.revokeObjectURL(cropImage);
    setCropImage(null);
    setCropSlot(null);
    setCroppedAreaPixels(null);
  }, [cropImage]);

  const { data: categoriesData = [] } = useQuery<string[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(getApiUrl("/api/categories"));
      return res.json();
    },
  });
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-preview"],
    queryFn: async () => {
      const cats = categoriesData || [];
      if (!cats.length) return {} as Record<string, string[]>;
      const entries = await Promise.all(cats.map(async (c) => {
        const res = await fetch(getApiUrl(`/api/subcategories?category=${encodeURIComponent(c)}`));
        const arr = await res.json();
        return [c, arr] as const;
      }));
      return Object.fromEntries(entries);
    },
    enabled: (categoriesData || []).length > 0,
  });

  const topCategories = (() => {
    const allSubs = new Set(Object.values(subsByCat || {}).flat());
    return (categoriesData || []).filter((c) => !allSubs.has(c));
  })();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmData, setConfirmData] = useState<
    | { type: "category"; name: string }
    | { type: "sub"; category: string; name: string }
    | null
  >(null);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState<string>("");
  const [editingSub, setEditingSub] = useState<{ category: string; name: string } | null>(null);
  const [editingSubValue, setEditingSubValue] = useState<string>("");
  const [addingCategoryOpen, setAddingCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [openItem, setOpenItem] = useState<string | undefined>(undefined);
  const addCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await authFetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      if (!res.ok) throw new Error("Add category failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.refetchQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Category added");
      setNewCategoryName("");
      setAddingCategoryOpen(false);
    },
  });
  const delCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await authFetch(`/api/categories?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete category failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.refetchQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Category deleted");
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Delete failed";
      toast(msg);
    },
  });
  const updateCategoryMutation = useMutation({
    mutationFn: async ({ oldName, newName }: { oldName: string; newName: string }) => {
      const res = await authFetch("/api/categories", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ oldName, newName }) });
      if (!res.ok) throw new Error("Update category failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.refetchQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview", categoriesData] });
      qc.refetchQueries({ queryKey: ["subcategories-preview", categoriesData] });
      toast("Category updated");
    },
  });
  const addSubMutation = useMutation({
    mutationFn: async ({ category, name }: { category: string; name: string }) => {
      const res = await authFetch("/api/subcategories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, name }) });
      if (!res.ok) throw new Error("Add subcategory failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.refetchQueries({ queryKey: ["subcategories"] });
      toast("Subcategory added");
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      setAddingSubFor(null);
      setNewSubName("");
    },
  });
  const updateSubMutation = useMutation({
    mutationFn: async ({ category, oldName, newName }: { category: string; oldName: string; newName: string }) => {
      const res = await authFetch("/api/subcategories", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, oldName, newName }) });
      if (!res.ok) throw new Error("Update subcategory failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.refetchQueries({ queryKey: ["subcategories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Subcategory updated");
    },
  });
  const delSubMutation = useMutation({
    mutationFn: async ({ category, name }: { category: string; name: string }) => {
      const res = await authFetch(`/api/subcategories?category=${encodeURIComponent(category)}&name=${encodeURIComponent(name)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete subcategory failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.refetchQueries({ queryKey: ["subcategories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Subcategory deleted");
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Delete failed";
      toast(msg);
    },
  });
  const [selectedSub, setSelectedSub] = useState<string>("");
  const { data: formSubcats = [] } = useQuery<string[]>({
    queryKey: ["subcategories", form.category],
    queryFn: async () => {
      const cat = form.category;
      if (!cat) return [];
      const res = await fetch(getApiUrl(`/api/subcategories?category=${encodeURIComponent(cat)}`));
      return res.json();
    },
    enabled: !!form.category,
  });
<<<<<<< HEAD
  const { data: banners = [] } = useQuery<string[]>({
    queryKey: ["banners"],
    queryFn: async () => {
      const res = await fetch(getApiUrl("/api/banners"));
      return res.json();
    },
  });
  const [bannerCropImage, setBannerCropImage] = useState<string | null>(null);
  const [bannerCrop, setBannerCrop] = useState({ x: 0, y: 0 });
  const [bannerZoom, setBannerZoom] = useState(1);
  const [bannerCroppedAreaPixels, setBannerCroppedAreaPixels] = useState<Area | null>(null);
  const [isEditingBanner, setIsEditingBanner] = useState(false);

  // Banner crop functions
  const onBannerCropComplete = useCallback((croppedArea: Area, croppedAreaPixels: Area) => {
    setBannerCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const createBannerImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      if (url.startsWith("https://") && !url.startsWith("blob:")) {
        image.crossOrigin = "anonymous";
      }
      const timeout = setTimeout(() => {
        reject(new Error("Image load timeout"));
      }, 10000);
      image.addEventListener("load", () => {
        clearTimeout(timeout);
        if (image.naturalWidth === 0 || image.naturalHeight === 0) {
          reject(new Error("Image failed to load properly"));
        } else {
          resolve(image);
        }
      });
      image.addEventListener("error", () => {
        clearTimeout(timeout);
        reject(new Error("Failed to load image"));
      });
      image.src = url;
    });

  const getBannerCroppedImg = async (
    imageSrc: string,
    pixelCrop: Area
  ): Promise<Blob> => {
    const image = await createBannerImage(imageSrc);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("No 2d context");
    }

    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;

    const sourceX = pixelCrop.x * scaleX;
    const sourceY = pixelCrop.y * scaleY;
    const sourceWidth = pixelCrop.width * scaleX;
    const sourceHeight = pixelCrop.height * scaleY;

    const outputWidth = Math.round(pixelCrop.width);
    const outputHeight = Math.round(pixelCrop.height);
    
    canvas.width = outputWidth;
    canvas.height = outputHeight;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.drawImage(
      image,
      Math.round(sourceX),
      Math.round(sourceY),
      Math.round(sourceWidth),
      Math.round(sourceHeight),
      0,
      0,
      outputWidth,
      outputHeight
    );

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to create blob"));
          }
        },
        "image/jpeg",
        0.95
      );
    });
  };

  const handleBannerCropComplete = async () => {
    if (!bannerCropImage || !bannerCroppedAreaPixels) {
      toast.error("Please crop the image first");
      return;
    }

    try {
      if (bannerCroppedAreaPixels.width <= 0 || bannerCroppedAreaPixels.height <= 0) {
        toast.error("Invalid crop area");
        return;
      }

      const croppedBlob = await getBannerCroppedImg(bannerCropImage, bannerCroppedAreaPixels);
      
      if (!croppedBlob || croppedBlob.size === 0) {
        toast.error("Failed to create cropped image");
        return;
      }

      const croppedFile = new File([croppedBlob], `banner-${Date.now()}.jpg`, { type: "image/jpeg" });
      const fd = new FormData();
      fd.append("files", croppedFile);
      
      const res = await authFetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        toast.error("Failed to upload cropped image");
        return;
      }

      const data = await res.json();
      const urls = data.urls || [];
      if (urls.length) {
        // Delete all existing banners first
        if (banners.length > 0) {
          const deletePromises = banners.map(banner => 
            authFetch("/api/banners", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url: banner }),
            })
          );
          await Promise.all(deletePromises);
        }
        // Add new banner
        addBannersMutation.mutate([urls[0]]);
        toast.success("Banner cropped and uploaded successfully");
      }

      // Close crop dialog
      if (bannerCropImage.startsWith("blob:")) {
        URL.revokeObjectURL(bannerCropImage);
      }
      setBannerCropImage(null);
      setBannerCroppedAreaPixels(null);
      setIsEditingBanner(false);
    } catch (e: any) {
      console.error("Banner crop error:", e);
      toast.error(e?.message || "Failed to crop banner");
    }
  };

  const handleBannerCropCancel = () => {
    if (bannerCropImage && bannerCropImage.startsWith("blob:")) {
      URL.revokeObjectURL(bannerCropImage);
    }
    setBannerCropImage(null);
    setBannerCroppedAreaPixels(null);
    setIsEditingBanner(false);
  };

  const handleBannerFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const imageUrl = URL.createObjectURL(file);
    setBannerCropImage(imageUrl);
    setBannerCrop({ x: 0, y: 0 });
    setBannerZoom(1);
    setBannerCroppedAreaPixels(null);
    setIsEditingBanner(true);
    
    e.target.value = "";
  };
  const { data: carousel = [] } = useQuery<string[]>({
    queryKey: ["carousel"],
    queryFn: async () => {
      const res = await fetch(getApiUrl("/api/carousel"));
      return res.json();
    },
  });
  const saveCarouselMutation = useMutation({
    mutationFn: async (images: string[]) => {
      const res = await authFetch("/api/carousel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images }) });
      if (!res.ok) throw new Error("Save carousel failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["carousel"] });
      qc.refetchQueries({ queryKey: ["carousel"] });
      toast("Carousel updated");
    },
  });
  const addBannersMutation = useMutation({
    mutationFn: async (urls: string[]) => {
      const res = await authFetch("/api/banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Add banners failed");
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["banners"] });
      qc.refetchQueries({ queryKey: ["banners"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to add banners");
    },
  });
  const deleteBannerMutation = useMutation({
    mutationFn: async (url: string) => {
      const res = await authFetch("/api/banners", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Delete banner failed");
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["banners"] });
      qc.refetchQueries({ queryKey: ["banners"] });
      toast.success("Banner removed successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to delete banner");
    },
  });
=======
>>>>>>> 723bcc050aecce6702216b7fdb9fd377d534da14

  const [adminSearchTerm, setAdminSearchTerm] = useState("");
  const adminPageRef = useRef<HTMLDivElement>(null);

  const handleAdminPageSearch = useCallback(() => {
    const q = adminSearchTerm.trim().toLowerCase();
    if (!q) return;
    const container = adminPageRef.current;
    if (!container) return;
    const candidates = container.querySelectorAll("h1, h2, h3, h4, label");
    for (const el of candidates) {
      const text = (el.textContent || "").trim().toLowerCase();
      if (text && text.includes(q)) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    toast.info("No matching section or label on this page.");
  }, [adminSearchTerm]);

  function ColorOptionsEditor() {
    return (
      <div className="space-y-3">
        {colorItems.map((ci, idx) => (
          <div key={`color-${idx}`} className="space-y-2">
            <button
              type="button"
              className="relative w-16 h-16 rounded-md overflow-hidden border bg-card flex items-center justify-center"
              onClick={() => {
                const el = document.getElementById(`color-file-${idx}`) as HTMLInputElement | null;
                el?.click();
              }}
            >
              {ci.file || ci.imageUrl ? (
                <>
                  <img src={ci.file ? URL.createObjectURL(ci.file) : (ci.imageUrl || "/placeholder.svg")} alt="color" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    className="absolute top-1 right-1 bg-background/70 rounded-md p-1"
                    onClick={(e) => { e.stopPropagation(); setColorItems((items) => items.map((it, i) => i === idx ? { ...it, file: null, imageUrl: undefined } : it)); }}
                    aria-label="Remove"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              ) : (
                <ImagePlus className="h-6 w-6 text-muted-foreground" />
              )}
            </button>
            <input id={`color-file-${idx}`} type="file" accept="image/*" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setColorItems((items) => items.map((it, i) => i === idx ? { ...it, file: f, imageUrl: undefined } : it));
            }} />
            <Input
              placeholder="Target URL"
              value={ci.url}
              onChange={(e) => setColorItems((items) => items.map((it, i) => i === idx ? { ...it, url: e.target.value } : it))}
            />
            <div>
              <Button variant="destructive" size="sm" onClick={() => setColorItems((items) => items.filter((_, i) => i !== idx))}>Remove</Button>
            </div>
          </div>
        ))}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setColorItems((items) => [...items, { file: null, url: "" }])}>Add Color</Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={adminPageRef} className="container max-w-[1400px] px-4 md:px-8 py-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
        <h1 className="font-serif text-2xl md:text-3xl font-bold">Admin Dashboard</h1>
        <div className="flex w-full md:w-auto items-center gap-2">
          <Input
            value={adminSearchTerm}
            onChange={(e) => setAdminSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdminPageSearch();
            }}
            placeholder="Search this page (labels, sections)"
            className="flex-1 md:w-[260px]"
          />
          <Button className="whitespace-nowrap" onClick={handleAdminPageSearch}>Search</Button>
        </div>
      </div>

      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,440px)] gap-4 md:gap-8 items-start">
        <div className="bg-card rounded-lg p-4 md:p-5 space-y-2">
          <h2 className="font-serif text-xl font-bold">Add Product</h2>
          <div>
            <Label>Name <span className="text-destructive">*</span></Label>
            <Input
              value={form.name}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50);
                setForm((f) => ({ ...f, name: raw }));
              }}
              placeholder="Enter the product name"
              maxLength={50}
            />
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <div>
              <Label>Price <span className="text-destructive">*</span></Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10">₹</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={form.price ? Number(form.price).toLocaleString() : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 8);
                    setForm((f) => ({ ...f, price: raw }));
                  }}
                  onWheel={(e) => e.currentTarget.blur()}
                  onBlur={(e) => {
                    if (form.price && Number(form.price) < 1000) {
                      toast.error("Price must be at least ₹1000");
                    }
                  }}
                  placeholder="1000"
                  className="pl-8"
                />
              </div>
            </div>
            <div>
              <Label>Discount (%)</Label>
              <Input
                type="text"
                inputMode="numeric"
                value={form.discount}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, "").slice(0, 3);
                  const num = raw === "" ? "" : Math.min(Number(raw), 100).toString();
                  setForm((f) => ({ ...f, discount: num }));
                }}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="Eg: 10"
              />
            </div>
            <div>
              <Label>Cutoff</Label>
              <Input
                type="text"
                inputMode="numeric"
                value={form.originalPrice}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, "").slice(0, 7);
                  setForm((f) => ({ ...f, originalPrice: raw }));
                }}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="Eg: 100"
              />
            </div>
            <div>
              <Label>Save Amount</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10">₹</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={form.saveAmount ? Number(form.saveAmount).toLocaleString() : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 7);
                    setForm((f) => ({ ...f, saveAmount: raw }));
                  }}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="1000"
                  className="pl-8"
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {form.originalPrice && (
              <span className="text-muted-foreground line-through">₹{Number(form.originalPrice).toLocaleString()}</span>
            )}
            {form.saveAmount && (
              <Badge variant="secondary">Save ₹{Number(form.saveAmount).toLocaleString()}</Badge>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <Label>Images</Label>
              <span className="text-xs text-muted-foreground">({(thumbnailFile ? 1 : 0) + files.filter(Boolean).length}/6 - 1 main + 5 additional)</span>
              <span className="text-xs text-muted-foreground">Ideal ratio: <strong>~3.3:4 (portrait)</strong> — crop tool opens when you select an image.</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {/* Main Image (index 0) */}
              <div className="relative">
                <input
                  id="main-image-picker"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    if (f) {
                      setCropSlot("main");
                      setCropImage(URL.createObjectURL(f));
                      setCrop({ x: 0, y: 0 });
                      setCropZoom(1);
                      setCroppedAreaPixels(null);
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById("main-image-picker") as HTMLInputElement | null;
                    el?.click();
                  }}
                  className="relative w-full aspect-[33/42] rounded-md overflow-hidden border-2 bg-background flex flex-col items-center justify-center hover:border-primary transition-colors"
                >
                  {thumbnailFile ? (
                    <>
                      <img src={URL.createObjectURL(thumbnailFile)} alt="Main Image" className="w-full h-full object-cover" />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 text-center font-medium">
                        Main Image
                      </div>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="absolute top-1 right-1 h-6 w-6 p-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          setThumbnailFile(null);
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-6 w-6 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground text-center px-1">Main Image</span>
                    </>
                  )}
                </button>
              </div>
              {/* Additional Images (indices 1-5) */}
              {[0,1,2,3,4].map((i) => {
                const imageFile = files[i];
                const imageIndex = i + 1;
                return (
                  <div key={i} className="relative">
                    <input
                      id={`additional-image-picker-${i}`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        if (f) {
                          setCropSlot(i);
                          setCropImage(URL.createObjectURL(f));
                          setCrop({ x: 0, y: 0 });
                          setCropZoom(1);
                          setCroppedAreaPixels(null);
                        }
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById(`additional-image-picker-${i}`) as HTMLInputElement | null;
                        el?.click();
                      }}
                      className="relative w-full aspect-[33/42] rounded-md overflow-hidden border-2 bg-background flex flex-col items-center justify-center hover:border-primary transition-colors"
                    >
                      {imageFile ? (
                        <>
                          <img src={URL.createObjectURL(imageFile)} alt={`Image ${imageIndex}`} className="w-full h-full object-cover" />
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 text-center font-medium">
                            Image {imageIndex}
                          </div>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="absolute top-1 right-1 h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFiles((prev) => {
                                const next = [...prev];
                                next[i] = null;
                                return next;
                              });
                            }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="h-6 w-6 text-muted-foreground mb-1" />
                          <span className="text-xs text-muted-foreground text-center px-1">Image {imageIndex}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Color</Label>
            <ColorOptionsEditor />
          </div>
          <div>
            <Label>Stock <span className="text-destructive">*</span></Label>
            <Input
              type="text"
              inputMode="numeric"
              value={form.stock}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, "").slice(0, 5);
                setForm((f) => ({ ...f, stock: raw }));
              }}
              onWheel={(e) => e.currentTarget.blur()}
              placeholder="Eg: 50"
            />
          </div>
          <div>
            <Label>Category <span className="text-destructive">*</span></Label>
            <div className="space-y-2">
              <Select value={form.category} onValueChange={(v) => {
                setForm({ ...form, category: v });
                setSelectedSub("");
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  {topCategories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.category && formSubcats.length > 0 && (
                <div className="space-y-1.5">
                  <Label>Subcategory <span className="text-destructive">*</span></Label>
                  <Select value={selectedSub} onValueChange={setSelectedSub}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Subcategory" />
                    </SelectTrigger>
                    <SelectContent>
                      {formSubcats.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
          
          {/* Description, Details, and Care Instructions */}
          <div className="space-y-4">
            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enter product description..."
                className="min-h-[100px]"
              />
            </div>
            <div>
              <Label>Details</Label>
              <Textarea
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
                placeholder="Enter product details (e.g., Size & Fit, Measurements, Occasion, etc.)..."
                className="min-h-[100px]"
              />
            </div>
            <div>
              <Label>Care Instructions</Label>
              <Textarea
                value={form.care}
                onChange={(e) => setForm({ ...form, care: e.target.value })}
                placeholder="Enter care instructions..."
                className="min-h-[100px]"
              />
            </div>
          </div>
          
          <Button
            onClick={async () => {
              if (!form.name?.trim()) {
                toast.error("Name is required");
                return;
              }
              if (!form.price || String(form.price).trim() === "") {
                toast.error("Price is required");
                return;
              }
              if (!thumbnailFile && !form.images?.trim()) {
                toast.error("Main image is required");
                return;
              }
              if (form.stock === "" || form.stock == null) {
                toast.error("Stock is required");
                return;
              }
              if (!form.category?.trim()) {
                toast.error("Category is required");
                return;
              }
              if (formSubcats.length > 0 && !selectedSub?.trim()) {
                toast.error("Please select a subcategory");
                return;
              }
              let thumbUrl: string | null = null;
              if (thumbnailFile) {
                const tfd = new FormData();
                tfd.append("files", thumbnailFile);
                const tres = await authFetch("/api/upload", { method: "POST", body: tfd });
                const tdata = await tres.json();
                thumbUrl = (tdata.urls || [])[0] || null;
              }
              let uploaded: string[] = [];
              const selected = files.filter(Boolean) as File[];
              if (selected.length) {
                const fd = new FormData();
                selected.forEach((f) => fd.append("files", f));
                const res = await authFetch("/api/upload", { method: "POST", body: fd });
                const data = await res.json();
                uploaded = data.urls || [];
              }
              const thumbInputUrl = form.images.trim();
              const firstImage = thumbUrl || (thumbInputUrl ? thumbInputUrl : undefined);
              const urls = [] as string[];
              const maxImages = 6; // 1 main + 5 additional
              const allImages = firstImage ? [firstImage, ...uploaded, ...urls] : [...uploaded, ...urls];
              if (allImages.length > maxImages) {
                toast.error(`Maximum ${maxImages} images allowed (1 main + 5 additional). Please remove ${allImages.length - maxImages} image(s).`);
                return;
              }
              const imagesArray = allImages;
              // prepare colorLinks from editor state
              const colorLinks = colorItems.filter((ci) => ci.file || ci.imageUrl);
              const filesToUpload = colorLinks.filter((ci) => ci.file).map((ci) => ci.file!)
              let uploadedColorUrls: string[] = [];
              if (filesToUpload.length) {
                const cfd = new FormData();
                filesToUpload.forEach((f) => cfd.append("files", f));
                const cres = await authFetch("/api/upload", { method: "POST", body: cfd });
                const cdata = await cres.json();
                uploadedColorUrls = cdata.urls || [];
              }
              let colorUrlIndex = 0;
              const finalColorLinks = colorItems.map((ci) => {
                const hasFile = !!ci.file;
                return {
                  image: hasFile ? uploadedColorUrls[colorUrlIndex++] : (ci.imageUrl || ""),
                  url: ci.url,
                };
              }).filter((x) => x.image && x.url);

              await createMutation.mutateAsync({
                name: form.name,
                price: Number(form.price),
                images: imagesArray,
                stock: Number(form.stock || 0),
                category: selectedSub || form.category,
                originalPrice: form.originalPrice ? Number(form.originalPrice) : undefined,
                saveAmount: form.saveAmount ? Number(form.saveAmount) : undefined,
                discount: form.discount ? Number(form.discount) : undefined,
                colorLinks: finalColorLinks,
                description: form.description.trim() || undefined,
                details: form.details.trim() || undefined,
                care: form.care.trim() || undefined,
              });
              setForm({ ...initialForm, description: "", details: "", care: "" });
              setSelectedSub("");
              setThumbnailFile(null);
              setFiles([null, null, null, null, null]);
              setSelectedPreviewIndex(0);
              setColorItems([]);
      const mainEl = document.getElementById("main-image-picker") as HTMLInputElement | null;
      if (mainEl) mainEl.value = "";
      [0,1,2,3,4].forEach((i) => {
        const el = document.getElementById(`additional-image-picker-${i}`) as HTMLInputElement | null;
        if (el) el.value = "";
      });
            }}
          >
            Create
          </Button>
        </div>

        <div className="bg-card rounded-lg p-4 md:p-5 space-y-2 w-full shrink-0">
          <h2 className="font-serif text-xl font-bold">Product Preview</h2>
          {form.name ? (
            <div className="space-y-2">
              {(() => {
                const sources = [
                  thumbnailFile ? URL.createObjectURL(thumbnailFile) : (form.images.trim() || ""),
                  ...files.map((f) => (f ? URL.createObjectURL(f) : "")),
                ].filter(Boolean);
                const current = sources[selectedPreviewIndex] ?? sources[0] ?? "/placeholder.svg";
                return (
                  <>
                    <div className="relative overflow-hidden rounded-lg bg-background aspect-[33/42] w-full max-w-[360px] mb-2 border border-border">
                      <img src={current} alt={form.name} className="h-full w-full object-cover" />
                      {form.discount && (
                        <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground">
                          {form.discount}% OFF
                        </Badge>
                      )}
                    </div>
                    {sources.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {sources.map((src, index) => (
                          <button
                            key={index}
                            onClick={() => setSelectedPreviewIndex(index)}
                            className={`flex-shrink-0 aspect-[33/42] h-12 rounded-md overflow-hidden border-2 ${
                              selectedPreviewIndex === index ? "border-primary" : "border-transparent"
                            }`}
                          >
                            <img src={src} alt={`preview ${index + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
              <h3 className="font-serif text-lg font-medium">{form.name}</h3>
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold">₹{form.price}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-lg bg-background aspect-[33/42] w-full max-w-[360px] border border-border flex items-center justify-center">
                <div className="flex flex-col items-center justify-center text-muted-foreground">
                  <div className="h-14 w-14 rounded-full border border-border flex items-center justify-center">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                  <div className="mt-3 text-sm">Preview will appear here</div>
                  <div className="text-xs mt-1">Use ~3.3:4 (portrait) images — crop when you upload</div>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="md:col-span-2 bg-card rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold">Categories</h2>
            <button
              type="button"
              className="text-primary hover:underline"
              onClick={() => setAddingCategoryOpen((v) => !v)}
              aria-label="Add category"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
          {addingCategoryOpen && (
            <div className="flex gap-2">
              <Input placeholder="Category Name" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} />
              <Button
                variant="secondary"
                onClick={() => {
                  const name = newCategoryName.trim();
                  if (!name) return;
                  addCategoryMutation.mutate(name);
                }}
              >Add</Button>
            </div>
          )}
          <div className="h-[600px] overflow-y-auto rounded-md border w-full">
            <Accordion type="single" collapsible className="w-full" value={openItem} onValueChange={setOpenItem}>
              {topCategories.map((c) => (
                <AccordionItem key={c} value={c}>
                  <AccordionTrigger className="px-3 pr-16">
                    <div className="flex w-full items-center justify-between">
                      {editingCategory === c ? (
                        <div className="flex items-center gap-2">
                          <Input value={editingCategoryValue} onChange={(e) => setEditingCategoryValue(e.target.value)} className="h-8 w-48" />
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const v = editingCategoryValue.trim();
                              if (!v || v === c) { setEditingCategory(null); return; }
                              updateCategoryMutation.mutate({ oldName: c, newName: v });
                              setEditingCategory(null);
                            }}
                          >Save</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setEditingCategory(null); }}
                          >Cancel</Button>
                        </div>
                      ) : (
                        <span>{c}</span>
                      )}
                      <div className="flex items-center">
                        <button
                          type="button"
                          className="ml-4 mr-2 text-muted-foreground hover:text-foreground"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditingCategory(c);
                            setEditingCategoryValue(c);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="ml-2 mr-2 text-primary hover:underline"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setAddingSubFor(c);
                            setOpenItem(c);
                            setTimeout(() => {
                              const el = document.getElementById(`new-sub-input-${c}`) as HTMLInputElement | null;
                              el?.focus();
                            }, 0);
                          }}
                          aria-label="Add subcategory"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="ml-2 mr-4 text-destructive hover:underline"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setConfirmData({ type: "category", name: c });
                            setConfirmOpen(true);
                          }}
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-3 pt-4">
                    {addingSubFor === c && (
                      <div className="flex flex-wrap items-center gap-2 mb-2 mt-1 w-full">
                        <Input
                          id={`new-sub-input-${c}`}
                          placeholder="New Subcategory"
                          value={newSubName}
                          onChange={(e) => setNewSubName(e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 40))}
                          maxLength={40}
                          className="h-9 min-w-0 flex-1"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const name = newSubName.trim();
                            if (!name) return;
                            addSubMutation.mutate({ category: c, name });
                          }}
                        >Add</Button>
                        <Button size="sm" variant="ghost" onClick={() => { setAddingSubFor(null); setNewSubName(""); }}>Cancel</Button>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {(subsByCat[c] || []).map((s) => (
                        <span key={s} className="text-xs rounded-md border px-2 py-1 flex items-center gap-1">
                          {editingSub && editingSub.category === c && editingSub.name === s ? (
                            <>
                              <Input value={editingSubValue} onChange={(e) => setEditingSubValue(e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 40))} maxLength={40} className="h-7 w-40 text-xs" />
                              <Button
                                size="sm"
                                className="h-7 px-2"
                                onClick={() => {
                                  const v = editingSubValue.trim();
                                  if (!v || v === s) { setEditingSub(null); return; }
                                  updateSubMutation.mutate({ category: c, oldName: s, newName: v });
                                  setEditingSub(null);
                                }}
                              >Save</Button>
                              <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditingSub(null)}>Cancel</Button>
                            </>
                          ) : (
                            <>
                              <span>{s}</span>
                              <button
                                type="button"
                                className="ml-1 text-muted-foreground hover:text-foreground"
                                onClick={() => { setEditingSub({ category: c, name: s }); setEditingSubValue(s); }}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                className="ml-1 text-muted-foreground hover:text-destructive"
                                onClick={() => {
                                  setConfirmData({ type: "sub", category: c, name: s });
                                  setConfirmOpen(true);
                                }}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </span>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmData
                ? `Delete ${confirmData.type === "category" ? "category" : "subcategory"} "${confirmData.name}"?`
                : ""}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete? Deleting this will remove {confirmData?.type === "category" ? "this category and all its subcategories" : "this subcategory"}.
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmData) return;
                if (confirmData.type === "category") {
                  delCategoryMutation.mutate(confirmData.name);
                } else {
                  delSubMutation.mutate({ category: confirmData.category, name: confirmData.name });
                }
                setConfirmOpen(false);
                setConfirmData(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={cropImage !== null} onOpenChange={(open) => !open && handleProductCropCancel()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop image (portrait, ~3.3:4)</DialogTitle>
            <DialogDescription>Adjust the crop to fit the full product in frame — no excessive zoom. Grid lines are hidden.</DialogDescription>
          </DialogHeader>
          <div className="relative h-[320px] w-full rounded-md overflow-hidden bg-muted/30">
            {cropImage && (
              <Cropper
                image={cropImage}
                crop={crop}
                zoom={cropZoom}
                aspect={PRODUCT_IMAGE_ASPECT}
                onCropChange={setCrop}
                onZoomChange={setCropZoom}
                onCropComplete={onProductCropComplete}
                showGrid={false}
              />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={handleProductCropCancel}>Cancel</Button>
            <Button onClick={handleProductCropApply}>Apply crop</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;