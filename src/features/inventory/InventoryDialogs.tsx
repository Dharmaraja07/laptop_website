import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/features/auth/AuthContext';
import { useBrands, useProductCategories } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import {
  createProductSchema,
  purchaseOrderSchema,
  stockAdjustmentSchema,
  stockTransferSchema,
  supplierPaymentSchema,
  supplierSchema,
  type CreateProductInput,
  type PurchaseOrderInput,
  type StockAdjustmentInput,
  type StockTransferInput,
  type SupplierInput,
  type SupplierPaymentInput,
} from '@/schemas/inventoryPos';
import type {
  InventoryItemRecord,
  PurchaseOrderRecord,
  SupplierRecord,
} from '@/types/inventory';

export function AddProductDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: categories = [] } = useProductCategories();
  const { data: brands = [] } = useBrands();

  const form = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      sku: '',
      barcode: '',
      nameEn: '',
      categorySlug: 'accessories',
      brandName: 'Dell',
      costPrice: 1000,
      sellingPrice: 1490,
      taxRate: 18,
      initialStock: 5,
      reorderLevel: 3,
      warrantyMonths: 12,
      isSerialized: false,
    },
  });

  const mut = useMutation({
    mutationFn: (v: CreateProductInput) => inventoryRepository.createProduct(v, user!),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      toast({ title: `Product ${created.sku} added`, variant: 'success' });
      form.reset();
      onOpenChange(false);
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add New Hardware Product</DialogTitle>
          <DialogDescription>Register SKU, barcode, pricing, and opening stock.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mut.mutate(v))} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="np-sku">SKU *</Label>
              <Input id="np-sku" {...form.register('sku')} placeholder="ST-ACC-HUB01" />
              {form.formState.errors.sku && (
                <p className="text-xs text-destructive">{form.formState.errors.sku.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="np-bar">Barcode</Label>
              <Input id="np-bar" {...form.register('barcode')} placeholder="890100100999" />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="np-name">Product Name *</Label>
            <Input id="np-name" {...form.register('nameEn')} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Category</Label>
              <Controller
                control={form.control}
                name="categorySlug"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.slug} value={c.slug}>
                          {c.name.en}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-1">
              <Label>Brand</Label>
              <Controller
                control={form.control}
                name="brandName"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {brands.map((b) => (
                        <SelectItem key={b.id} value={b.name}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="np-cost">Cost ₹</Label>
              <Input id="np-cost" type="number" {...form.register('costPrice')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="np-sell">Price ₹</Label>
              <Input id="np-sell" type="number" {...form.register('sellingPrice')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="np-stock">Opening Qty</Label>
              <Input id="np-stock" type="number" {...form.register('initialStock')} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="np-reorder">Reorder At</Label>
              <Input id="np-reorder" type="number" {...form.register('reorderLevel')} />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Controller
              control={form.control}
              name="isSerialized"
              render={({ field }) => (
                <Checkbox
                  id="np-ser"
                  checked={field.value}
                  onCheckedChange={(c) => field.onChange(Boolean(c))}
                />
              )}
            />
            <Label htmlFor="np-ser" className="font-normal">
              Track individual serial numbers (laptops, desktops, printers, SSDs)
            </Label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary">
              Save Product
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StockAdjustAndTransferDialog({
  open,
  onOpenChange,
  items,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  items: InventoryItemRecord[];
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [mode, setMode] = useState<'adjust' | 'transfer'>('adjust');

  const uniqueProducts = Array.from(
    new Map(items.map((i) => [i.productId, i])).values()
  );

  const adjForm = useForm<StockAdjustmentInput>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      productId: uniqueProducts[0]?.productId || '',
      warehouseLocation: 'Main Store',
      quantityChange: 1,
      reason: 'audit_correction',
      notes: '',
    },
  });

  const trForm = useForm<StockTransferInput>({
    resolver: zodResolver(stockTransferSchema),
    defaultValues: {
      productId: uniqueProducts[0]?.productId || '',
      fromWarehouse: 'Main Store',
      toWarehouse: 'Service Lab Reserve',
      quantity: 1,
      notes: '',
    },
  });

  const adjMut = useMutation({
    mutationFn: (v: StockAdjustmentInput) => inventoryRepository.adjustStock(v, user!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      toast({ title: 'Stock adjusted transactionally', variant: 'success' });
      onOpenChange(false);
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  const trMut = useMutation({
    mutationFn: (v: StockTransferInput) => inventoryRepository.transferStock(v, user!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      toast({ title: 'Warehouse stock transfer completed', variant: 'success' });
      onOpenChange(false);
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Stock Adjustment &amp; Warehouse Transfer</DialogTitle>
          <DialogDescription>Every change records an immutable movement audit entry.</DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === 'adjust' ? 'secondary' : 'outline'}
            onClick={() => setMode('adjust')}
          >
            Stock Adjustment
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === 'transfer' ? 'secondary' : 'outline'}
            onClick={() => setMode('transfer')}
          >
            Warehouse Transfer
          </Button>
        </div>

        {mode === 'adjust' ? (
          <form onSubmit={adjForm.handleSubmit((v) => adjMut.mutate(v))} className="space-y-3">
            <div className="space-y-1">
              <Label>Product</Label>
              <Controller
                control={adjForm.control}
                name="productId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueProducts.map((p) => (
                        <SelectItem key={p.productId} value={p.productId}>
                          {p.sku} — {p.productName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Warehouse</Label>
                <Controller
                  control={adjForm.control}
                  name="warehouseLocation"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Main Store">Main Store</SelectItem>
                        <SelectItem value="Service Lab Reserve">Service Lab Reserve</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="adj-qty">Delta (+/-)</Label>
                <Input id="adj-qty" type="number" {...adjForm.register('quantityChange')} />
              </div>
              <div className="space-y-1">
                <Label>Reason</Label>
                <Controller
                  control={adjForm.control}
                  name="reason"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="audit_correction">Audit Correction</SelectItem>
                        <SelectItem value="damage">Damaged Stock</SelectItem>
                        <SelectItem value="return">Returned Stock</SelectItem>
                        <SelectItem value="opening_stock">Opening Stock</SelectItem>
                        <SelectItem value="theft">Shrinkage / Loss</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="adj-notes">Notes</Label>
              <Input id="adj-notes" {...adjForm.register('notes')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary">
                Apply Adjustment
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={trForm.handleSubmit((v) => trMut.mutate(v))} className="space-y-3">
            <div className="space-y-1">
              <Label>Product</Label>
              <Controller
                control={trForm.control}
                name="productId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueProducts.map((p) => (
                        <SelectItem key={p.productId} value={p.productId}>
                          {p.sku} — {p.productName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>From</Label>
                <Controller
                  control={trForm.control}
                  name="fromWarehouse"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Main Store">Main Store</SelectItem>
                        <SelectItem value="Service Lab Reserve">Service Lab Reserve</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1">
                <Label>To</Label>
                <Controller
                  control={trForm.control}
                  name="toWarehouse"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Main Store">Main Store</SelectItem>
                        <SelectItem value="Service Lab Reserve">Service Lab Reserve</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="tr-qty">Quantity</Label>
                <Input id="tr-qty" type="number" min={1} {...trForm.register('quantity')} />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary">
                Transfer Stock
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function SupplierAndPoDialogs({
  supplierOpen,
  setSupplierOpen,
  poOpen,
  setPoOpen,
  payOpen,
  setPayOpen,
  suppliers,
  items,
  purchaseOrders,
}: {
  supplierOpen: boolean;
  setSupplierOpen: (o: boolean) => void;
  poOpen: boolean;
  setPoOpen: (o: boolean) => void;
  payOpen: boolean;
  setPayOpen: (o: boolean) => void;
  suppliers: SupplierRecord[];
  items: InventoryItemRecord[];
  purchaseOrders: PurchaseOrderRecord[];
}) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const supForm = useForm<SupplierInput>({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: '', contactPerson: '', phone: '', email: '', gstNumber: '', paymentTerms: 'Net 15 Days' },
  });

  const poForm = useForm<PurchaseOrderInput>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: {
      supplierId: suppliers[0]?.id || '',
      expectedDate: '',
      notes: '',
      items: [{ productId: items[0]?.productId || '', quantityOrdered: 2, unitCost: 10000, taxRate: 18 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control: poForm.control, name: 'items' });

  const payForm = useForm<SupplierPaymentInput>({
    resolver: zodResolver(supplierPaymentSchema),
    defaultValues: {
      supplierId: suppliers[0]?.id || '',
      purchaseOrderId: '',
      amount: 10000,
      method: 'bank_transfer',
      referenceNumber: '',
    },
  });

  const supMut = useMutation({
    mutationFn: (v: SupplierInput) => inventoryRepository.createSupplier(v),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['suppliers'] });
      toast({ title: 'Supplier added', variant: 'success' });
      supForm.reset();
      setSupplierOpen(false);
    },
  });

  const poMut = useMutation({
    mutationFn: (v: PurchaseOrderInput) => inventoryRepository.createPurchaseOrder(v),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      toast({ title: `Purchase Order ${created.poNumber} created`, variant: 'success' });
      setPoOpen(false);
    },
  });

  const payMut = useMutation({
    mutationFn: (v: SupplierPaymentInput) => inventoryRepository.recordSupplierPayment(v),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['suppliers'] });
      void qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      void qc.invalidateQueries({ queryKey: ['supplier-payments'] });
      toast({ title: 'Supplier payment recorded', variant: 'success' });
      setPayOpen(false);
    },
  });

  return (
    <>
      <Dialog open={supplierOpen} onOpenChange={setSupplierOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Hardware Supplier</DialogTitle>
          </DialogHeader>
          <form onSubmit={supForm.handleSubmit((v) => supMut.mutate(v))} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="sup-name">Supplier Name *</Label>
              <Input id="sup-name" {...supForm.register('name')} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="sup-phone">Phone *</Label>
                <Input id="sup-phone" {...supForm.register('phone')} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="sup-gst">GSTIN</Label>
                <Input id="sup-gst" {...supForm.register('gstNumber')} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSupplierOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary">
                Save Supplier
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={poOpen} onOpenChange={setPoOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Purchase Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={poForm.handleSubmit((v) => poMut.mutate(v))} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Supplier</Label>
                <Controller
                  control={poForm.control}
                  name="supplierId"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="po-exp">Expected Delivery</Label>
                <Input id="po-exp" type="date" {...poForm.register('expectedDate')} />
              </div>
            </div>

            <div className="space-y-2">
              {fields.map((f, idx) => (
                <div key={f.id} className="grid gap-2 rounded-lg border border-border p-2.5 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-5">
                    <Label className="text-xs">Product</Label>
                    <Controller
                      control={poForm.control}
                      name={`items.${idx}.productId`}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="h-9 text-xs">
                            <SelectValue placeholder="Product" />
                          </SelectTrigger>
                          <SelectContent>
                            {items.map((p) => (
                              <SelectItem key={p.productId} value={p.productId}>
                                {p.sku} — {p.productName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-xs">Qty</Label>
                    <Input type="number" min={1} className="h-9 text-xs" {...poForm.register(`items.${idx}.quantityOrdered`)} />
                  </div>
                  <div className="sm:col-span-3">
                    <Label className="text-xs">Unit Cost ₹</Label>
                    <Input type="number" className="h-9 text-xs" {...poForm.register(`items.${idx}.unitCost`)} />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => remove(idx)}
                      disabled={fields.length <= 1}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  append({
                    productId: items[0]?.productId || '',
                    quantityOrdered: 1,
                    unitCost: 5000,
                    taxRate: 18,
                  })
                }
              >
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPoOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary">
                Create PO
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Supplier Payment</DialogTitle>
          </DialogHeader>
          <form onSubmit={payForm.handleSubmit((v) => payMut.mutate(v))} className="space-y-3">
            <div className="space-y-1">
              <Label>Supplier</Label>
              <Controller
                control={payForm.control}
                name="supplierId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name} (Bal: ₹{s.outstandingBalance.toLocaleString('en-IN')})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="sp-amt">Amount ₹</Label>
                <Input id="sp-amt" type="number" {...payForm.register('amount')} />
              </div>
              <div className="space-y-1">
                <Label>Method</Label>
                <Controller
                  control={payForm.control}
                  name="method"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bank_transfer">NEFT / RTGS</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="cheque">Cheque</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Link PO (Optional)</Label>
              <Controller
                control={payForm.control}
                name="purchaseOrderId"
                render={({ field }) => (
                  <Select value={field.value || 'none'} onValueChange={(v) => field.onChange(v === 'none' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">General Account Payment</SelectItem>
                      {purchaseOrders.map((po) => (
                        <SelectItem key={po.id} value={po.id}>
                          {po.poNumber}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="sp-ref">Reference / UTR</Label>
              <Input id="sp-ref" {...payForm.register('referenceNumber')} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary">
                Record Payment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
