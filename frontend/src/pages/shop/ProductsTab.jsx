import { useEffect, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import { toast } from "sonner";
import DateRangeFilter from "@/components/DateRangeFilter";
import ExportButtons from "@/components/ExportButtons";
import { resolveRangeParams } from "@/lib/filters";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MagnifyingGlass, Plus, PencilSimple, Trash, Tag, ShoppingBag } from "@phosphor-icons/react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAGE_SIZE = 25;
const inr = new Intl.NumberFormat("en-IN");

const emptyDraft = { name: "", images: [""], price: "", sizes: [""], description: "", category: "", active: true };

const ProductsTab = () => {
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);
  const [filter, setFilter] = useState({ preset: "all_time", start_date: null, end_date: null });
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [showCategories, setShowCategories] = useState(false);

  const loadCategories = () => setCategories([]);
  const loadProducts = () => {
    const params = { ...resolveRangeParams(filter), page, page_size: PAGE_SIZE };
    if (search) params.search = search;
    if (category !== "all") params.status = category; // reuse status filter for category label
    axios.get(`${API}/fb/products`, { params })
      .then((r) => { setProducts(r.data.items || []); setTotal(r.data.total || 0); })
      .catch(() => toast.error("Failed to load products"));
  };

  useEffect(() => { loadCategories(); }, []);
  useEffect(() => { setPage(1); }, [filter, category, search]);
  useEffect(() => {
    const t = setTimeout(loadProducts, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, category, page, search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const startNew = () => {
    if (categories.length === 0) { toast.error("Create at least one category first."); return; }
    setEditingId(null);
    setDraft({ ...emptyDraft, category: categories[0].name });
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setDraft({
      name: p.name,
      images: p.images && p.images.length ? [...p.images] : [""],
      price: String(p.price),
      sizes: p.sizes && p.sizes.length ? [...p.sizes] : [""],
      description: p.description || "",
      category: p.category,
      active: !!p.active,
    });
  };

  const saveProduct = async () => {
    if (!draft.name.trim())  { toast.error("Product name is required"); return; }
    if (!draft.category)     { toast.error("Category is required"); return; }
    const price = Number(draft.price);
    if (!Number.isFinite(price) || price < 0) { toast.error("Enter a valid price"); return; }
    const payload = {
      name: draft.name.trim(),
      images: draft.images.map((s) => s.trim()).filter(Boolean),
      price,
      sizes: draft.sizes.map((s) => s.trim()).filter(Boolean),
      description: draft.description,
      category: draft.category,
      active: draft.active,
    };
    try {
      if (editingId) {
        await axios.patch(`${API}/shop/products/${editingId}`, payload);
        toast.success("Product updated — live in both apps");
      } else {
        await axios.post(`${API}/shop/products`, payload);
        toast.success("Product added — live in both apps");
      }
      setDraft(null); setEditingId(null);
      loadProducts();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Save failed");
    }
  };

  const doDelete = async (p) => {
    try {
      await axios.delete(`${API}/shop/products/${p.id}`);
      toast.success("Product removed");
      setDeleting(null);
      loadProducts();
    } catch {
      toast.error("Delete failed");
    }
  };

  const exportRowsBuild = async () => {
    const params = { ...resolveRangeParams(filter), page: 1, page_size: 1000 };
    if (search) params.search = search;
    if (category !== "all") params.status = category;
    const r = await axios.get(`${API}/fb/products`, { params });
    return (r.data.items || []).map((p) => ({
      "Product ID": p.product_id || p.productId || p.id,
      "Name": p.name || p.title || "",
      "Category": p.category || "",
      "Price (INR)": p.price ?? "",
      "Sizes": Array.isArray(p.sizes) ? p.sizes.join(", ") : "",
      "Active": p.active ? "Yes" : "No",
      "Created": (() => { try { return format(new Date(p.created_at || p.createdAt), "yyyy-MM-dd"); } catch { return ""; } })(),
    }));
  };

  return (
    <div className="space-y-4" data-testid="products-tab">
      <div className="flex flex-col md:flex-row md:items-center gap-3 md:justify-between flex-wrap">
        <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-secondary/60 w-full md:w-80">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            data-testid="product-search"
            placeholder="Search product name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent outline-none text-sm flex-1 placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-10 w-48 border-border bg-secondary/60" data-testid="product-category-filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <DateRangeFilter value={filter} onChange={setFilter} />
          <ExportButtons getRows={exportRowsBuild} filenameBase="shop-products" sheetName="Products" testIdPrefix="products-export" />
          <Button variant="outline" size="sm" className="border-border bg-secondary/60" onClick={() => setShowCategories(true)} data-testid="btn-manage-categories">
            <Tag size={13} className="mr-1" /> Categories
          </Button>
          <Button size="sm" className="bg-primary hover:bg-primary/90" onClick={startNew} data-testid="btn-add-product">
            <Plus size={13} className="mr-1" weight="bold" /> Add Product
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-hidden">
        {products.length === 0 ? <div className="p-10 text-sm text-muted-foreground">No products found.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground bg-secondary/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium">Photo</th>
                  <th className="px-4 py-3 font-medium">Product ID</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium text-right">Price</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p) => (
                  <tr key={p.id} data-testid={`product-row-${p.id}`} className="hover:bg-secondary/40">
                    <td className="px-4 py-3"><img src={(p.images && p.images[0]) || ""} alt="" className="h-11 w-11 rounded object-cover border border-border bg-secondary" /></td>
                    <td className="px-4 py-3 font-mono text-xs">{p.product_id}</td>
                    <td className="px-4 py-3">{p.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{p.category}</td>
                    <td className="px-4 py-3 text-right tabular-nums">₹ {inr.format(p.price)}</td>
                    <td className="px-4 py-3">
                      <span className={"text-[10px] uppercase tracking-widest px-2 py-1 rounded border " + (p.active ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10" : "text-muted-foreground border-border bg-secondary")}>{p.active ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => startEdit(p)} data-testid={`product-edit-${p.id}`} className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-primary/40 text-xs"><PencilSimple size={12} /> Edit</button>
                        <button onClick={() => setDeleting(p)} data-testid={`product-delete-${p.id}`} className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-rose-500/40 text-xs text-rose-300"><Trash size={12} /> Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="text-xs text-muted-foreground">{total} products • Page {page} of {totalPages}</div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="border-border">Prev</Button>
          <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="border-border">Next</Button>
        </div>
      </div>

      {/* Product Edit / Add Dialog */}
      <Dialog open={!!draft} onOpenChange={(v) => { if (!v) { setDraft(null); setEditingId(null); } }}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto" data-testid="product-dialog">
          <DialogTitle className="text-base flex items-center gap-2"><ShoppingBag size={16} className="text-primary" /> {editingId ? "Edit Product" : "Add New Product"}</DialogTitle>
          <DialogDescription>Changes reflect immediately in both User and Guruji apps.</DialogDescription>
          {draft && (
            <div className="space-y-3">
              <PField label="Product Name"><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} data-testid="product-field-name" placeholder="Rudraksha Mala 108 Beads" /></PField>
              <div className="grid grid-cols-2 gap-3">
                <PField label="Price (₹)"><Input inputMode="decimal" type="number" min="0" step="0.01" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} data-testid="product-field-price" /></PField>
                <PField label="Category">
                  <Select value={draft.category} onValueChange={(v) => setDraft({ ...draft, category: v })}>
                    <SelectTrigger className="h-10 border-border bg-secondary/60" data-testid="product-field-category"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </PField>
              </div>
              <PField label="Image URLs (one per line)">
                <Textarea rows={3} value={draft.images.join("\n")} onChange={(e) => setDraft({ ...draft, images: e.target.value.split("\n") })} placeholder="https://…" data-testid="product-field-images" />
              </PField>
              <PField label="Sizes (comma separated)">
                <Input value={draft.sizes.join(", ")} onChange={(e) => setDraft({ ...draft, sizes: e.target.value.split(",") })} placeholder="S, M, L" data-testid="product-field-sizes" />
              </PField>
              <PField label="Description">
                <Textarea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} data-testid="product-field-desc" />
              </PField>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => { setDraft(null); setEditingId(null); }} className="border-border">Cancel</Button>
                <Button onClick={saveProduct} data-testid="product-save" className="bg-primary hover:bg-primary/90">{editingId ? "Save Changes" : "Save Product"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(v) => !v && setDeleting(null)}>
        <AlertDialogContent data-testid="product-delete-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this product?</AlertDialogTitle>
            <AlertDialogDescription>This removes <strong>{deleting?.name}</strong> from both apps immediately. Existing orders won't be affected.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => doDelete(deleting)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CategoriesDialog
        open={showCategories}
        onClose={() => setShowCategories(false)}
        categories={categories}
        refresh={loadCategories}
      />
    </div>
  );
};

const PField = ({ label, children }) => (
  <div className="space-y-1"><Label className="text-xs text-muted-foreground">{label}</Label>{children}</div>
);

const CategoriesDialog = ({ open, onClose, categories, refresh }) => {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [deleting, setDeleting] = useState(null);

  const create = async () => {
    if (!name.trim()) { toast.error("Category name required"); return; }
    try {
      await axios.post(`${API}/shop/categories`, { name: name.trim(), description: desc });
      toast.success("Category created — available in product dropdowns");
      setName(""); setDesc("");
      refresh();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to create category");
    }
  };

  const doDelete = async (c) => {
    try {
      await axios.delete(`${API}/shop/categories/${c.id}`);
      toast.success("Category removed");
      setDeleting(null);
      refresh();
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Failed to remove");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="bg-card border-border max-w-md" data-testid="categories-dialog">
          <DialogTitle>Product Categories</DialogTitle>
          <DialogDescription>Categories become available in every product dropdown across both apps.</DialogDescription>
          <div className="space-y-3">
            <div className="rounded border border-border divide-y divide-border">
              {categories.length === 0 ? <div className="p-3 text-sm text-muted-foreground">No categories yet.</div> :
                categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-2" data-testid={`category-row-${c.id}`}>
                    <div>
                      <div className="text-sm">{c.name}</div>
                      <div className="text-[11px] text-muted-foreground">{c.product_count} product{c.product_count === 1 ? "" : "s"}</div>
                    </div>
                    <button onClick={() => setDeleting(c)} data-testid={`category-delete-${c.id}`} className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-border bg-secondary/60 hover:bg-secondary hover:border-rose-500/40 text-xs text-rose-300">
                      <Trash size={12} /> Delete
                    </button>
                  </div>
                ))}
            </div>
            <div className="space-y-2 border-t border-border pt-3">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">Create New Category</div>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" data-testid="category-new-name" />
              <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description (optional)" />
              <Button onClick={create} className="w-full bg-primary hover:bg-primary/90" data-testid="category-save"><Plus size={13} className="mr-1" weight="bold" /> Save Category</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(v) => !v && setDeleting(null)}>
        <AlertDialogContent data-testid="category-delete-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>{deleting?.product_count > 0 ? `${deleting?.product_count} product(s) still use this category — reassign them first.` : "The category will be removed from both apps."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => doDelete(deleting)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ProductsTab;
