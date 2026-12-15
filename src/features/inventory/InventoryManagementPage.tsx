import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  Barcode,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Edit3,
  ImagePlus,
  Layers,
  Plus,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/AuthContext';
import {
  AddProductDialog,
  StockAdjustAndTransferDialog,
  SupplierAndPoDialogs,
} from '@/features/inventory/InventoryDialogs';
import { ProductImagesDialog } from '@/features/inventory/ProductImagesDialog';
import {
  ProductEditDialog,
  ProductVariantsDialog,
} from '@/features/inventory/ProductEditAndVariantsModal';
import { PurchaseReturnsSection } from '@/features/inventory/PurchaseReturnsSection';
import { useToast } from '@/hooks/useToast';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import type { InventoryItemRecord, PurchaseOrderRecord, SerialStatus } from '@/types/inventory';
import { formatCurrency, formatDateTime } from '@/utils/format';

export function InventoryManagementPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [addProdOpen, setAddProdOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [poOpen, setPoOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [imageProduct, setImageProduct] = useState<InventoryItemRecord | null>(null);
  const [editProduct, setEditProduct] = useState<InventoryItemRecord | null>(null);
  const [variantProduct, setVariantProduct] = useState<InventoryItemRecord | null>(null);

  const [grnPo, setGrnPo] = useState<PurchaseOrderRecord | null>(null);
  const [grnQtys, setGrnQtys] = useState<Record<string, number>>({});
  const [grnSerials, setGrnSerials] = useState<Record<string, string>>({});

  const [newSerialProductId, setNewSerialProductId] = useState('');
  const [newSerialValue, setNewSerialValue] = useState('');

  const { data: items = [] } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: () => inventoryRepository.listInventory(),
  });

  const { data: serials = [] } = useQuery({
    queryKey: ['inventory-serials'],
    queryFn: () => inventoryRepository.listSerialNumbers(),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ['inventory-movements'],
    queryFn: () => inventoryRepository.listMovements(),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => inventoryRepository.listSuppliers(),
  });

  const { data: purchaseOrders = [] } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: () => inventoryRepository.listPurchaseOrders(),
  });

  const receivePoMut = useMutation({
    mutationFn: async () => {
      if (!grnPo || !user) return;
      const receipts = grnPo.items
        .map((it) => {
          const qty = grnQtys[it.id] ?? 0;
          const snText = grnSerials[it.id] || '';
          const serialList = snText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          return { poItemId: it.id, quantityReceived: qty, serialNumbers: serialList };
        })
        .filter((r) => r.quantityReceived > 0);
      if (receipts.length === 0) throw new Error('Enter quantity > 0 to receive');
      return inventoryRepository.receivePurchaseOrder(grnPo.id, receipts, user);
    },
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-serials'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      void qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      void qc.invalidateQueries({ queryKey: ['suppliers'] });
      toast({ title: `Goods receipt processed for ${updated?.poNumber}`, variant: 'success' });
      setGrnPo(null);
      setGrnQtys({});
      setGrnSerials({});
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'GRN failed', variant: 'error' }),
  });

  const addSerialMut = useMutation({
    mutationFn: () =>
      inventoryRepository.addSerialNumber(
        newSerialProductId || items.find((i) => i.isSerialized)?.productId || '',
        newSerialValue
      ),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['inventory-serials'] });
      setNewSerialValue('');
      toast({ title: `Serial ${created.serialNumber} registered`, variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  const serialStatusMut = useMutation({
    mutationFn: ({ serialId, status }: { serialId: string; status: SerialStatus }) =>
      inventoryRepository.updateSerialStatus(serialId, status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['inventory-serials'] });
      toast({ title: 'Serial number status updated', variant: 'success' });
    },
  });

  const cancelPoMut = useMutation({
    mutationFn: (poId: string) => inventoryRepository.cancelPurchaseOrder(poId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      toast({ title: 'Purchase order cancelled', variant: 'warning' });
    },
  });

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (lowStockOnly && item.quantityOnHand > item.reorderLevel) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${item.sku} ${item.barcode || ''} ${item.productName} ${item.brandName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, lowStockOnly, search]);

  const totalUnits = items.reduce((sum, i) => sum + i.quantityOnHand, 0);
  const lowStockCount = items.filter((i) => i.quantityOnHand <= i.reorderLevel).length;
  const totalPayables = suppliers.reduce((sum, s) => sum + s.outstandingBalance, 0);

  return (
    <div className="container space-y-7 py-10 sm:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Badge variant="secondary">Inventory &amp; Procurement</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Inventory, Serial Numbers &amp; Purchases
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setAdjustOpen(true)}>
            <ArrowLeftRight className="h-4 w-4" />
            Adjust / Transfer
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => setAddProdOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Active SKUs</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{items.length}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15">
              <Boxes className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Units On Hand</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">{totalUnits}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/15">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Low-Stock Alerts</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-warning">{lowStockCount}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/10 text-warning ring-1 ring-warning/15">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Supplier Payables</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {formatCurrency(totalPayables)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary ring-1 ring-secondary/15">
              <Truck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="stock">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1">
          <TabsTrigger value="stock">Stock &amp; Products</TabsTrigger>
          <TabsTrigger value="serials">Serial Numbers ({serials.length})</TabsTrigger>
          <TabsTrigger value="movements">Movements ({movements.length})</TabsTrigger>
          <TabsTrigger value="purchases">Suppliers &amp; POs</TabsTrigger>
        </TabsList>

        {/* Tab 1: Stock & Products */}
        <TabsContent value="stock" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, barcode, or product name..."
                className="pl-9"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant={lowStockOnly ? 'secondary' : 'outline'}
              onClick={() => setLowStockOnly((p) => !p)}
            >
              <AlertTriangle className="h-4 w-4" />
              Low Stock Only ({lowStockCount})
            </Button>
          </div>

          <Card>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">SKU / Barcode</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Warehouse</th>
                    <th className="px-4 py-3 text-right">Cost</th>
                    <th className="px-4 py-3 text-right">Sell Price</th>
                    <th className="px-4 py-3 text-right">On Hand</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredItems.map((item) => {
                    const isLow = item.quantityOnHand <= item.reorderLevel;
                    return (
                      <tr key={item.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-mono text-xs">
                          <div className="font-semibold text-foreground">{item.sku}</div>
                          {item.barcode && (
                            <div className="text-muted-foreground">{item.barcode}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">{item.productName}</div>
                          <div className="text-xs text-muted-foreground">
                            {item.brandName} &bull; {item.isSerialized ? 'Serialized' : 'Bulk'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">{item.warehouseLocation}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-xs">
                          {formatCurrency(item.costPrice)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold">
                          {formatCurrency(item.sellingPrice)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-bold">
                          {item.quantityOnHand}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              item.quantityOnHand <= 0
                                ? 'destructive'
                                : isLow
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {item.quantityOnHand <= 0
                              ? 'Out of Stock'
                              : isLow
                                ? 'Low Stock'
                                : 'Healthy'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditProduct(item)}
                              title="Edit product"
                              aria-label={`Edit ${item.sku}`}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setVariantProduct(item)}
                              title="Manage variants"
                              aria-label={`Variants ${item.sku}`}
                            >
                              <Layers className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setImageProduct(item)}
                              title="Manage product images"
                            >
                              <ImagePlus className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 2: Serial Numbers */}
        <TabsContent value="serials" className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div className="min-w-[220px] flex-1 space-y-1">
                <Label className="text-xs">Serialized Product</Label>
                <select
                  aria-label="Serialized Product"
                  className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                  value={newSerialProductId || items.find((i) => i.isSerialized)?.productId || ''}
                  onChange={(e) => setNewSerialProductId(e.target.value)}
                >
                  {items
                    .filter((i) => i.isSerialized)
                    .map((i) => (
                      <option key={i.id} value={i.productId}>
                        {i.sku} — {i.productName}
                      </option>
                    ))}
                </select>
              </div>
              <div className="w-64 space-y-1">
                <Label htmlFor="new-sn" className="text-xs">
                  New Serial Number
                </Label>
                <Input
                  id="new-sn"
                  value={newSerialValue}
                  onChange={(e) => setNewSerialValue(e.target.value)}
                  placeholder="e.g., SN-X1C-202699"
                  className="font-mono uppercase"
                />
              </div>
              <Button type="button" variant="secondary" onClick={() => addSerialMut.mutate()}>
                <Barcode className="h-4 w-4" />
                Register Serial
              </Button>
            </CardContent>
          </Card>

          <Card>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Serial Number</th>
                    <th className="px-4 py-3">SKU &amp; Product</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {serials.map((sn) => (
                    <tr key={sn.id}>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                        {sn.serialNumber}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        <span className="font-mono text-muted-foreground">{sn.sku}</span> —{' '}
                        {sn.productName}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              sn.status === 'in_stock'
                                ? 'success'
                                : sn.status === 'sold'
                                  ? 'secondary'
                                  : sn.status === 'damaged'
                                    ? 'destructive'
                                    : 'warning'
                            }
                          >
                            {sn.status}
                          </Badge>
                          {sn.status !== 'sold' && (
                            <select
                              aria-label={`Status for ${sn.serialNumber}`}
                              value={sn.status}
                              onChange={(e) =>
                                serialStatusMut.mutate({
                                  serialId: sn.id,
                                  status: e.target.value as SerialStatus,
                                })
                              }
                              className="h-7 rounded border border-input bg-card px-1.5 text-[11px]"
                            >
                              <option value="in_stock">in_stock</option>
                              <option value="reserved">reserved</option>
                              <option value="damaged">damaged</option>
                              <option value="returned">returned</option>
                            </select>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                        {sn.saleNumber || sn.purchaseOrderNumber || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 3: Stock Movements */}
        <TabsContent value="movements">
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Delta</th>
                    <th className="px-4 py-3">Notes / Ref</th>
                    <th className="px-4 py-3">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {movements.map((mov) => (
                    <tr key={mov.id} className="text-xs">
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatDateTime(mov.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {mov.sku} — {mov.productName}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{mov.movementType}</Badge>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold ${
                          mov.quantityDelta >= 0 ? 'text-success' : 'text-destructive'
                        }`}
                      >
                        {mov.quantityDelta > 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {mov.referenceNumber ? `${mov.referenceNumber} • ` : ''}
                        {mov.notes}
                      </td>
                      <td className="px-4 py-3">{mov.performedByName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 4: Suppliers & Purchase Orders */}
        <TabsContent value="purchases" className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setSupplierOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Supplier
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setPayOpen(true)}>
              <CreditCard className="h-4 w-4" />
              Record Supplier Payment
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => setPoOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Purchase Order
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {suppliers.map((sup) => (
              <Card key={sup.id}>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="font-mono text-xs text-muted-foreground">
                      {sup.supplierCode} &bull; {sup.gstNumber || 'No GSTIN'}
                    </p>
                    <p className="font-semibold text-foreground">{sup.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {sup.phone} &bull; {sup.paymentTerms}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Outstanding</p>
                    <p className="text-base font-bold tabular-nums text-warning">
                      {formatCurrency(sup.outstandingBalance)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Purchase Orders</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {purchaseOrders.map((po) => (
                <div
                  key={po.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-secondary">
                        {po.poNumber}
                      </span>
                      <Badge
                        variant={
                          po.status === 'received'
                            ? 'success'
                            : po.status === 'partial'
                              ? 'warning'
                              : 'secondary'
                        }
                      >
                        {po.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-medium">{po.supplierName}</p>
                    <p className="text-xs text-muted-foreground">
                      {po.items.length} line item(s) &bull; Total: {formatCurrency(po.totalAmount)}{' '}
                      &bull; Paid: {formatCurrency(po.paidAmount)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['draft', 'ordered'].includes(po.status) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => cancelPoMut.mutate(po.id)}
                      >
                        <XCircle className="h-4 w-4 text-destructive" />
                        Cancel PO
                      </Button>
                    )}
                    {po.status !== 'received' && po.status !== 'cancelled' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setGrnPo(po);
                          const defaults: Record<string, number> = {};
                          po.items.forEach((it) => {
                            defaults[it.id] = Math.max(0, it.quantityOrdered - it.quantityReceived);
                          });
                          setGrnQtys(defaults);
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Receive Goods (GRN)
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <PurchaseReturnsSection purchaseOrders={purchaseOrders} />
        </TabsContent>
      </Tabs>

      <AddProductDialog open={addProdOpen} onOpenChange={setAddProdOpen} />
      <ProductImagesDialog product={imageProduct} onClose={() => setImageProduct(null)} />
      <ProductEditDialog product={editProduct} onClose={() => setEditProduct(null)} />
      <ProductVariantsDialog product={variantProduct} onClose={() => setVariantProduct(null)} />
      <StockAdjustAndTransferDialog open={adjustOpen} onOpenChange={setAdjustOpen} items={items} />
      <SupplierAndPoDialogs
        supplierOpen={supplierOpen}
        setSupplierOpen={setSupplierOpen}
        poOpen={poOpen}
        setPoOpen={setPoOpen}
        payOpen={payOpen}
        setPayOpen={setPayOpen}
        suppliers={suppliers}
        items={items}
        purchaseOrders={purchaseOrders}
      />

      {/* Goods Receipt (GRN) Modal */}
      <Dialog open={Boolean(grnPo)} onOpenChange={(o) => !o && setGrnPo(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Goods Receipt Note (GRN) — {grnPo?.poNumber}</DialogTitle>
            <DialogDescription>
              Confirm received quantities and optionally enter comma-separated serial numbers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {grnPo?.items.map((item) => {
              const remaining = item.quantityOrdered - item.quantityReceived;
              return (
                <div key={item.id} className="space-y-2 rounded-xl border border-border p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{item.productName}</span>
                    <span className="text-xs text-muted-foreground">Remaining: {remaining}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <Label className="text-xs">Qty Receiving</Label>
                      <Input
                        type="number"
                        min={0}
                        max={remaining}
                        value={grnQtys[item.id] ?? 0}
                        onChange={(e) =>
                          setGrnQtys((prev) => ({
                            ...prev,
                            [item.id]: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                    {item.isSerialized && (
                      <div className="sm:col-span-2">
                        <Label className="text-xs">Serial Numbers (comma-separated)</Label>
                        <Input
                          value={grnSerials[item.id] ?? ''}
                          onChange={(e) =>
                            setGrnSerials((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="SN001, SN002..."
                          className="font-mono"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setGrnPo(null)}>
                Cancel
              </Button>
              <Button type="button" variant="secondary" onClick={() => receivePoMut.mutate()}>
                Confirm Goods Receipt
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
