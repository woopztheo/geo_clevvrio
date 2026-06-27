"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Loader2, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface Product {
  id: string;
  name: string;
  url: string | null;
  description: string | null;
  category: string | null;
  priceRange: string | null;
  featuresJson: string[] | null;
  active: boolean;
  createdAt: string;
}

const addSchema = z.object({
  name: z.string().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  description: z.string().optional(),
  category: z.string().optional(),
  priceRange: z.string().optional(),
});

type AddForm = z.infer<typeof addSchema>;

export default function ProductsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [items, setItems] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);

  const form = useForm<AddForm>({
    resolver: zodResolver(addSchema),
    defaultValues: { name: "", url: "", description: "", category: "", priceRange: "" },
  });

  async function fetch_() {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/products`);
    const json = await res.json();
    setItems(json.data ?? []);
    setLoading(false);
  }

  React.useEffect(() => { fetch_(); }, [brandId]);

  async function onAdd(data: AddForm) {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) { setOpen(false); form.reset(); fetch_(); }
  }

  async function onDelete(id: string) {
    await fetch(`/api/organizations/${org}/brands/${brandId}/products/${id}`, { method: "DELETE" });
    fetch_();
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading products…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Products</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {items.length} products — helps AI analysis understand your product line
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              Add product
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add product</DialogTitle>
            </DialogHeader>
            <form onSubmit={form.handleSubmit(onAdd)} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label>Product name *</Label>
                <Input placeholder="Acme CRM Pro" {...form.register("name")} />
                {form.formState.errors.name && (
                  <p className="text-xs text-[#C0392B]">{form.formState.errors.name.message}</p>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Product URL</Label>
                <Input placeholder="https://acme-crm.example.com/pro" {...form.register("url")} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Category</Label>
                  <Input placeholder="CRM" {...form.register("category")} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Price range</Label>
                  <Input placeholder="$49/mo" {...form.register("priceRange")} />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Description</Label>
                <Textarea placeholder="Brief description of this product…" {...form.register("description")} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Add"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {items.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <p className="text-sm font-medium text-[#1E2426]">No products added</p>
          <p className="text-xs text-[#6E7775] mt-1 mb-4">
            Add your products so AI can associate specific features and prices with your brand.
          </p>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add first product
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#D8D3CD] rounded p-4 flex items-start justify-between gap-4 hover:border-[#1E2426] transition-colors"
            >
              <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-[#1E2426]">{item.name}</p>
                  {item.category && (
                    <span className="text-[10px] text-[#6E7775] border border-[#D8D3CD] rounded px-1.5 py-0.5">
                      {item.category}
                    </span>
                  )}
                  {item.priceRange && (
                    <span className="text-[10px] text-[#1A7F5A] border border-[#1A7F5A]/20 bg-[#1A7F5A]/5 rounded px-1.5 py-0.5">
                      {item.priceRange}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="text-[11px] text-[#6E7775] leading-relaxed">{item.description}</p>
                )}
                {item.featuresJson && item.featuresJson.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {item.featuresJson.slice(0, 5).map((f) => (
                      <span key={f} className="text-[10px] bg-[#F5F2EE] text-[#6E7775] rounded px-1.5 py-0.5">
                        {f}
                      </span>
                    ))}
                    {item.featuresJson.length > 5 && (
                      <span className="text-[10px] text-[#6E7775]">+{item.featuresJson.length - 5} more</span>
                    )}
                  </div>
                )}
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-[#6E7775] hover:text-[#1E2426] flex items-center gap-1 w-fit"
                  >
                    {item.url.replace(/^https?:\/\//, "")}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onDelete(item.id)}
                className="text-[#C0392B] hover:bg-[#F8D7DA] shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
