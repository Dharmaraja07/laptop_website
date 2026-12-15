import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Barcode,
  CloudOff,
  CreditCard,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/AuthContext';
import { EnquiryInboxTab } from '@/features/dashboard/EnquiryInboxTab';
import { OrdersManagementTab } from '@/features/orders/OrdersManagementTab';
import { InvoicePrintModal } from '@/features/pos/InvoicePrintModal';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useToast } from '@/hooks/useToast';
import { offlineDb } from '@/lib/offlineDb';
import { syncQueueService } from '@/lib/syncQueue';
import { inventoryRepository } from '@/repositories/inventoryRepository';
import { posRepository } from '@/repositories/posRepository';
import { staffRepository } from '@/repositories/staffRepository';
import { calculatePosCartTotals, validateSplitPayments } from '@/services/posCalculations';
import type { InventoryItemRecord } from '@/types/inventory';
import type { PaymentEntry, PaymentMethod, PosCartItem, SaleRecord } from '@/types/pos';
import { formatCurrency, formatDateTime } from '@/utils/format';

export function PosAndSalesPage() {
  const { user, can } = useAuth();
  const { toast } = useToast();
  const isOnline = useOnlineStatus();
  const qc = useQueryClient();

  const [scanInput, setScanInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [cartDiscount, setCartDiscount] = useState(0);

  const [billingName, setBillingName] = useState('Walk-in Customer');
  const [billingPhone, setBillingPhone] = useState('');
  const [billingGstin, setBillingGstin] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [heldCarts, setHeldCarts] = useState<
    Array<{ id: string; billingName: string; cart: PosCartItem[]; cartDiscount: number; savedAt: string }>
  >(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('smarttech_pos_held_carts_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [payments, setPayments] = useState<PaymentEntry[]>([{ method: 'cash', amount: 0 }]);
  const [activeInvoiceSale, setActiveInvoiceSale] = useState<SaleRecord | null>(null);

  const posDraftOwner = user?.id || 'pos-staff';

  useEffect(() => {
    void offlineDb
      .loadDraft<{ cart: PosCartItem[]; billingName: string; cartDiscount: number }>(
        'pos_cart',
        posDraftOwner
      )
      .then((draft) => {
        if (draft?.payload?.cart?.length) {
          setCart(draft.payload.cart);
          setBillingName(draft.payload.billingName || 'Walk-in Customer');
          setCartDiscount(draft.payload.cartDiscount || 0);
        }
      });
  }, [posDraftOwner]);

  useEffect(() => {
    if (cart.length > 0) {
      void offlineDb.saveDraft('pos_cart', posDraftOwner, { cart, billingName, cartDiscount });
    }
  }, [cart, billingName, cartDiscount, posDraftOwner]);

  const [returnSale, setReturnSale] = useState<SaleRecord | null>(null);
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [returnReason, setReturnReason] = useState('');
  const [returnCondition, setReturnCondition] = useState<'restock' | 'damaged'>('restock');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('cash');

  const { data: inventory = [] } = useQuery({
    queryKey: ['inventory-items'],
    queryFn: () => inventoryRepository.listInventory(),
  });

  const { data: serials = [] } = useQuery({
    queryKey: ['inventory-serials'],
    queryFn: () => inventoryRepository.listSerialNumbers(),
  });

  const { data: sales = [] } = useQuery({
    queryKey: ['pos-sales'],
    queryFn: () => posRepository.listSales(),
  });

  const { data: directoryUsers = [] } = useQuery({
    queryKey: ['admin-staff-users'],
    queryFn: () => staffRepository.listUsers(),
  });
  const registeredCustomers = useMemo(
    () => directoryUsers.filter((u) => u.role === 'customer'),
    [directoryUsers]
  );

  const persistHeldCarts = (
    next: Array<{ id: string; billingName: string; cart: PosCartItem[]; cartDiscount: number; savedAt: string }>
  ) => {
    setHeldCarts(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('smarttech_pos_held_carts_v1', JSON.stringify(next));
    }
  };

  const holdCurrentCart = () => {
    if (cart.length === 0) return;
    const next = [
      {
        id: `hold-${Date.now()}`,
        billingName: billingName || 'Walk-in Customer',
        cart,
        cartDiscount,
        savedAt: new Date().toISOString(),
      },
      ...heldCarts,
    ];
    persistHeldCarts(next);
    setCart([]);
    setCartDiscount(0);
    setBillingName('Walk-in Customer');
    setBillingPhone('');
    setSelectedCustomerId('');
    toast({ title: 'Cart parked on hold', variant: 'default' });
  };

  const resumeHeldCart = (heldId: string) => {
    const target = heldCarts.find((h) => h.id === heldId);
    if (!target) return;
    setCart(target.cart);
    setCartDiscount(target.cartDiscount);
    setBillingName(target.billingName);
    persistHeldCarts(heldCarts.filter((h) => h.id !== heldId));
    toast({ title: `Resumed cart for ${target.billingName}`, variant: 'success' });
  };

  const mainStoreItems = useMemo(
    () => inventory.filter((i) => i.warehouseLocation === 'Main Store'),
    [inventory]
  );

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySalesTotal = sales
    .filter((s) => s.status !== 'cancelled' && s.createdAt.slice(0, 10) === todayStr)
    .reduce((sum, s) => sum + s.totalAmount, 0);
  const availableSkuCount = mainStoreItems.filter((i) => i.quantityOnHand > 0).length;
  const returnRequestsCount = sales.reduce((sum, s) => sum + s.returns.length, 0);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mainStoreItems.filter((item) => {
      if (!q) return true;
      return `${item.sku} ${item.barcode || ''} ${item.productName} ${item.brandName}`
        .toLowerCase()
        .includes(q);
    });
  }, [mainStoreItems, searchQuery]);

  const totals = useMemo(() => calculatePosCartTotals(cart, cartDiscount), [cart, cartDiscount]);

  const addToCart = (item: InventoryItemRecord) => {
    const avail = item.quantityOnHand - item.quantityReserved;
    if (avail <= 0) {
      toast({ title: `${item.productName} is out of stock`, variant: 'warning' });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.productId === item.productId);
      if (existing) {
        if (existing.quantity >= avail) {
          toast({ title: `Max available stock reached (${avail})`, variant: 'warning' });
          return prev;
        }
        return prev.map((c) =>
          c.productId === item.productId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          productId: item.productId,
          sku: item.sku,
          barcode: item.barcode,
          productName: item.productName,
          unitPrice: item.sellingPrice,
          taxRate: item.taxRate,
          quantity: 1,
          discountAmount: 0,
          isSerialized: item.isSerialized,
          selectedSerials: [],
          maxStock: avail,
        },
      ];
    });
  };

  const handleBarcodeScan = (e: React.FormEvent) => {
    e.preventDefault();
    const code = scanInput.trim().toLowerCase();
    if (!code) return;
    const match = mainStoreItems.find(
      (i) => i.barcode?.toLowerCase() === code || i.sku.toLowerCase() === code
    );
    if (!match) {
      toast({ title: `No product matches barcode/SKU "${scanInput}"`, variant: 'warning' });
      return;
    }
    addToCart(match);
    setScanInput('');
  };

  const toggleSerialForCartItem = (productId: string, serialNumber: string) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.productId !== productId) return c;
        const exists = c.selectedSerials.includes(serialNumber);
        const nextSerials = exists
          ? c.selectedSerials.filter((s) => s !== serialNumber)
          : c.selectedSerials.length < c.quantity
            ? [...c.selectedSerials, serialNumber]
            : c.selectedSerials;
        return { ...c, selectedSerials: nextSerials };
      })
    );
  };

  const checkoutMut = useMutation({
    mutationFn: () => {
      const effectivePayments =
        payments.length === 1 && payments[0].amount === 0
          ? [{ ...payments[0], amount: totals.totalAmount }]
          : payments;

      return posRepository.completeSale(
        {
          customerId: selectedCustomerId || undefined,
          billingName,
          billingPhone,
          billingGstin,
          items: cart,
          payments: effectivePayments,
          cartDiscount,
        },
        user!
      );
    },
    onSuccess: (sale) => {
      void qc.invalidateQueries({ queryKey: ['pos-sales'] });
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-serials'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      setCart([]);
      setCartDiscount(0);
      setPayments([{ method: 'cash', amount: 0 }]);
      void offlineDb.deleteDraft('pos_cart', posDraftOwner);
      setActiveInvoiceSale(sale);
      toast({ title: `Sale ${sale.saleNumber} completed`, variant: 'success' });
    },
    onError: (err) => {
      toast({ title: err instanceof Error ? err.message : 'Checkout failed', variant: 'error' });
    },
  });

  const returnMut = useMutation({
    mutationFn: () => {
      if (!returnSale) throw new Error('No sale selected');
      const items = Object.entries(returnQtys)
        .filter(([, qty]) => qty > 0)
        .map(([saleItemId, quantity]) => ({ saleItemId, quantity }));
      return posRepository.processSaleReturn(
        {
          saleId: returnSale.id,
          reason: returnReason,
          condition: returnCondition,
          refundMethod,
          items,
        },
        user!
      );
    },
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['pos-sales'] });
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      void qc.invalidateQueries({ queryKey: ['inventory-serials'] });
      void qc.invalidateQueries({ queryKey: ['inventory-movements'] });
      toast({ title: `Return processed for ${updated.saleNumber}`, variant: 'success' });
      setReturnSale(null);
      setReturnQtys({});
      setReturnReason('');
    },
    onError: (err) => {
      toast({ title: err instanceof Error ? err.message : 'Return failed', variant: 'error' });
    },
  });

  const effectivePaymentsForValidation =
    payments.length === 1 && payments[0].amount === 0 && totals.totalAmount > 0
      ? [{ ...payments[0], amount: totals.totalAmount }]
      : payments;
  const paymentCheck = validateSplitPayments(effectivePaymentsForValidation, totals.totalAmount);

  return (
    <div className="container space-y-7 py-10 sm:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <Badge variant="secondary">Point of Sale &amp; Billing</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            POS Terminal &amp; Sales History
          </h1>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/services">Service Center Desk</Link>
        </Button>
      </div>

      {/* Sales Staff Real-Data Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Today&apos;s POS Sales</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{formatCurrency(todaySalesTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Invoices Recorded</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{sales.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Available SKUs (Main Store)</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-success">{availableSkuCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Processed Returns</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{returnRequestsCount}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="pos">
        <TabsList className="grid w-full max-w-2xl grid-cols-2 sm:grid-cols-4 h-auto gap-1">
          <TabsTrigger value="pos">POS Terminal</TabsTrigger>
          <TabsTrigger value="history">Sales &amp; Returns ({sales.length})</TabsTrigger>
          <TabsTrigger value="orders">Online Orders</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries &amp; Inbox</TabsTrigger>
        </TabsList>

        {/* POS Terminal */}
        <TabsContent value="pos" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left: Scanner + Catalogue */}
            <div className="space-y-4 lg:col-span-7">
              <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
                  <form onSubmit={handleBarcodeScan} className="flex gap-2">
                    <div className="relative flex-1">
                      <Barcode className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-secondary" />
                      <Input
                        value={scanInput}
                        onChange={(e) => setScanInput(e.target.value)}
                        placeholder="Scan barcode / SKU + Enter"
                        className="pl-9 font-mono"
                      />
                    </div>
                    <Button type="submit" variant="secondary" size="sm" className="h-10">
                      Add
                    </Button>
                  </form>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter catalogue..."
                      className="pl-9"
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-3 sm:grid-cols-2">
                {filteredCatalog.map((item) => {
                  const avail = item.quantityOnHand - item.quantityReserved;
                  return (
                    <Card
                      key={item.id}
                      className="flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-elevated"
                    >
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted-foreground">{item.sku}</span>
                          <Badge variant={avail > 0 ? 'success' : 'destructive'}>
                            {avail > 0 ? `${avail} in stock` : 'Out'}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 text-sm font-semibold">{item.productName}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-base font-bold tabular-nums">
                            {formatCurrency(item.sellingPrice)}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={avail <= 0}
                            onClick={() => addToCart(item)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Right: Cart & Split Payments */}
            <div className="space-y-4 lg:col-span-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span className="flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4 text-secondary" />
                      Current Cart ({cart.length})
                    </span>
                    <div className="flex items-center gap-2">
                      {cart.length > 0 && (
                        <button
                          type="button"
                          onClick={holdCurrentCart}
                          className="inline-flex items-center gap-1 text-xs font-medium text-secondary hover:underline"
                        >
                          <PauseCircle className="h-3.5 w-3.5" />
                          Hold
                        </button>
                      )}
                      {cart.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setCart([])}
                          className="text-xs font-medium text-destructive hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {heldCarts.length > 0 && (
                    <div className="space-y-1.5 rounded-xl border border-warning/35 bg-warning/5 p-2.5 text-xs">
                      <p className="font-semibold text-foreground">
                        Held Carts ({heldCarts.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {heldCarts.map((hc) => (
                          <Button
                            key={hc.id}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-[11px]"
                            onClick={() => resumeHeldCart(hc.id)}
                          >
                            <PlayCircle className="h-3 w-3 text-secondary" />
                            {hc.billingName} ({hc.cart.length})
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Customer Info */}
                  {registeredCustomers.length > 0 && (
                    <div>
                      <Label htmlFor="pos-reg-cust" className="text-xs">
                        Link Registered Customer (Optional)
                      </Label>
                      <select
                        id="pos-reg-cust"
                        value={selectedCustomerId}
                        onChange={(e) => {
                          const cid = e.target.value;
                          setSelectedCustomerId(cid);
                          const match = registeredCustomers.find((c) => c.id === cid);
                          if (match) {
                            setBillingName(match.fullName);
                            setBillingPhone(match.phone || '');
                          }
                        }}
                        className="mt-1 flex h-9 w-full rounded-xl border border-input bg-card px-3 text-xs"
                      >
                        <option value="">Walk-in / Unlinked Customer</option>
                        {registeredCustomers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.fullName} ({c.email})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="pos-cust" className="text-xs">
                        Customer / Billing Name
                      </Label>
                      <Input
                        id="pos-cust"
                        value={billingName}
                        onChange={(e) => setBillingName(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div>
                      <Label htmlFor="pos-phone" className="text-xs">
                        Phone
                      </Label>
                      <Input
                        id="pos-phone"
                        value={billingPhone}
                        onChange={(e) => setBillingPhone(e.target.value)}
                        placeholder="+91..."
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="pos-gst" className="text-xs">
                      Customer GSTIN (Optional)
                    </Label>
                    <Input
                      id="pos-gst"
                      value={billingGstin}
                      onChange={(e) => setBillingGstin(e.target.value)}
                      className="h-9 font-mono text-xs uppercase"
                    />
                  </div>

                  {/* Cart Lines */}
                  {cart.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                      Scan a barcode or click Add on any product to start billing.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((line) => {
                        const availSerials = serials.filter(
                          (s) => s.productId === line.productId && s.status === 'in_stock'
                        );
                        return (
                          <div
                            key={line.productId}
                            className="space-y-2 rounded-xl border border-border p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-foreground">
                                {line.productName}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.filter((c) => c.productId !== line.productId)
                                  )
                                }
                                className="text-muted-foreground hover:text-destructive"
                                aria-label="Remove item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  className="h-7 w-7"
                                  onClick={() =>
                                    setCart((prev) =>
                                      prev.map((c) =>
                                        c.productId === line.productId
                                          ? { ...c, quantity: Math.max(1, c.quantity - 1) }
                                          : c
                                      )
                                    )
                                  }
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-7 text-center font-mono font-semibold">
                                  {line.quantity}
                                </span>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="outline"
                                  className="h-7 w-7"
                                  onClick={() =>
                                    setCart((prev) =>
                                      prev.map((c) =>
                                        c.productId === line.productId
                                          ? {
                                              ...c,
                                              quantity: Math.min(c.maxStock, c.quantity + 1),
                                            }
                                          : c
                                      )
                                    )
                                  }
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>

                              <div className="flex items-center gap-2">
                                <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                  Disc ₹
                                  <Input
                                    type="number"
                                    min={0}
                                    value={line.discountAmount || ''}
                                    onChange={(e) =>
                                      setCart((prev) =>
                                        prev.map((c) =>
                                          c.productId === line.productId
                                            ? {
                                                ...c,
                                                discountAmount: Math.max(
                                                  0,
                                                  Number(e.target.value || 0)
                                                ),
                                              }
                                            : c
                                        )
                                      )
                                    }
                                    className="h-7 w-16 px-1.5 text-right font-mono text-[11px]"
                                  />
                                </label>
                                <span className="font-semibold tabular-nums">
                                  {formatCurrency(
                                    Math.max(0, line.unitPrice * line.quantity - line.discountAmount)
                                  )}
                                </span>
                              </div>
                            </div>

                            {line.isSerialized && availSerials.length > 0 && (
                              <div className="space-y-1 pt-1">
                                <p className="text-[11px] text-muted-foreground">
                                  Tag Serials ({line.selectedSerials.length}/{line.quantity}):
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {availSerials.slice(0, 6).map((sn) => {
                                    const picked = line.selectedSerials.includes(sn.serialNumber);
                                    return (
                                      <button
                                        key={sn.id}
                                        type="button"
                                        onClick={() =>
                                          toggleSerialForCartItem(line.productId, sn.serialNumber)
                                        }
                                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                                          picked
                                            ? 'border-secondary bg-secondary text-secondary-foreground'
                                            : 'border-border bg-muted/40 text-muted-foreground'
                                        }`}
                                      >
                                        {sn.serialNumber}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Totals & Discount */}
                  <div className="space-y-2 border-t border-border pt-3 text-xs">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="pos-disc">Cart Discount ₹</Label>
                      <Input
                        id="pos-disc"
                        type="number"
                        min={0}
                        value={cartDiscount}
                        onChange={(e) => setCartDiscount(Number(e.target.value || 0))}
                        className="h-8 w-28 text-right font-mono"
                      />
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatCurrency(totals.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>GST (CGST {formatCurrency(totals.cgstAmount)} + SGST {formatCurrency(totals.sgstAmount)})</span>
                      <span className="tabular-nums">{formatCurrency(totals.taxAmount)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                      <span>Payable Total</span>
                      <span className="tabular-nums text-secondary">
                        {formatCurrency(totals.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Split Payments */}
                  <div className="space-y-2 border-t border-border pt-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <CreditCard className="h-3.5 w-3.5 text-secondary" />
                        Payments (Split Supported)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() =>
                          setPayments((prev) => [...prev, { method: 'upi', amount: 0 }])
                        }
                      >
                        <Plus className="h-3 w-3" />
                        Split Pay
                      </Button>
                    </div>

                    {payments.map((pay, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <div className="col-span-4">
                          <Select
                            value={pay.method}
                            onValueChange={(v) =>
                              setPayments((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, method: v as PaymentMethod } : p
                                )
                              )
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">Cash</SelectItem>
                              <SelectItem value="upi">UPI</SelectItem>
                              <SelectItem value="card_manual">Card</SelectItem>
                              <SelectItem value="bank_transfer">Bank</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-4">
                          <Input
                            type="number"
                            min={0}
                            value={pay.amount || ''}
                            placeholder={String(totals.totalAmount)}
                            onChange={(e) =>
                              setPayments((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, amount: Number(e.target.value || 0) } : p
                                )
                              )
                            }
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div className="col-span-3">
                          <Input
                            value={pay.referenceNumber || ''}
                            placeholder="Ref / UTR"
                            onChange={(e) =>
                              setPayments((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, referenceNumber: e.target.value } : p
                                )
                              )
                            }
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div className="col-span-1 flex justify-end">
                          {payments.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPayments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    {cart.length > 0 && !paymentCheck.valid && (
                      <p className="text-xs text-warning">{paymentCheck.error}</p>
                    )}

                    <div className="flex flex-col gap-2 pt-2">
                      <Button
                        type="button"
                        size="lg"
                        variant="secondary"
                        className="w-full"
                        disabled={cart.length === 0 || !paymentCheck.valid || checkoutMut.isPending}
                        onClick={() => checkoutMut.mutate()}
                      >
                        Complete Sale &amp; Generate Invoice
                      </Button>

                      {!isOnline && cart.length > 0 && paymentCheck.valid && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="w-full"
                          onClick={async () => {
                            await syncQueueService.enqueuePosSale(
                              {
                                billingName,
                                billingPhone,
                                billingGstin,
                                items: cart,
                                payments: effectivePaymentsForValidation,
                                cartDiscount,
                              },
                              user!
                            );
                            await offlineDb.deleteDraft('pos_cart', posDraftOwner);
                            setCart([]);
                            toast({
                              title: 'Offline POS draft queued with stock conflict protection',
                              variant: 'warning',
                            });
                          }}
                        >
                          <CloudOff className="h-4 w-4" />
                          Queue Offline POS Draft (Safe Sync)
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Sales History & Returns */}
        <TabsContent value="history" className="mt-6 space-y-4">
          {sales.map((sale) => (
            <Card key={sale.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-secondary">
                      {sale.invoiceNumber}
                    </span>
                    <Badge
                      variant={
                        sale.status === 'completed'
                          ? 'success'
                          : sale.status === 'partial_refund'
                            ? 'warning'
                            : 'destructive'
                      }
                    >
                      {sale.status}
                    </Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {sale.saleNumber}
                    </span>
                  </div>
                  <p className="text-sm font-semibold">{sale.billingName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(sale.createdAt)} &bull; {sale.items.length} item(s) &bull; Paid:{' '}
                    <span className="font-semibold text-foreground">
                      {formatCurrency(sale.totalAmount)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveInvoiceSale(sale)}
                  >
                    <Printer className="h-4 w-4" />
                    A4 / 80mm Print
                  </Button>
                  {can('pos.operate') && sale.status !== 'refunded' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setReturnSale(sale);
                        const defaults: Record<string, number> = {};
                        sale.items.forEach((it) => {
                          defaults[it.id] = 0;
                        });
                        setReturnQtys(defaults);
                      }}
                    >
                      <RotateCcw className="h-4 w-4" />
                      Return / Refund
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="orders" className="mt-6">
          <OrdersManagementTab />
        </TabsContent>

        <TabsContent value="enquiries" className="mt-6">
          <EnquiryInboxTab />
        </TabsContent>
      </Tabs>

      <InvoicePrintModal sale={activeInvoiceSale} onClose={() => setActiveInvoiceSale(null)} />

      {/* Return & Refund Dialog */}
      <Dialog open={Boolean(returnSale)} onOpenChange={(o) => !o && setReturnSale(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Process Sale Return — {returnSale?.invoiceNumber}</DialogTitle>
            <DialogDescription>
              Restock returned units or log as damaged, and record customer refund.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {returnSale?.items.map((item) => {
              const returnable = item.quantity - item.returnedQuantity;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-border p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold">{item.description}</p>
                    <p className="text-muted-foreground">Returnable qty: {returnable}</p>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    max={returnable}
                    value={returnQtys[item.id] ?? 0}
                    onChange={(e) =>
                      setReturnQtys((prev) => ({
                        ...prev,
                        [item.id]: Number(e.target.value || 0),
                      }))
                    }
                    className="h-8 w-20 text-center font-mono"
                  />
                </div>
              );
            })}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Condition</Label>
                <Select
                  value={returnCondition}
                  onValueChange={(v) => setReturnCondition(v as 'restock' | 'damaged')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="restock">Good — Restock to Store</SelectItem>
                    <SelectItem value="damaged">Damaged — Do Not Restock</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Refund Method</Label>
                <Select
                  value={refundMethod}
                  onValueChange={(v) => setRefundMethod(v as PaymentMethod)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash Refund</SelectItem>
                    <SelectItem value="upi">UPI Transfer</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem value="card_manual">Card Reversal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="ret-reason">Reason *</Label>
              <Input
                id="ret-reason"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Customer exchanged model / DOA defect..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setReturnSale(null)}>
                Cancel
              </Button>
              <Button type="button" variant="secondary" onClick={() => returnMut.mutate()}>
                Confirm Return &amp; Refund
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
