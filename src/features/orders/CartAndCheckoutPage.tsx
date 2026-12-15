import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { QrCodeSvg } from '@/components/shared/DocumentBarcode';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/AuthContext';
import { useCart } from '@/hooks/useCart';
import { useWebsiteSettings } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import { orderRepository } from '@/repositories/orderRepository';
import type { OrderFulfillmentType, OrderPaymentMethod, OrderRecord } from '@/types/erp';
import { formatCurrency } from '@/utils/format';

export function CartAndCheckoutPage() {
  const { user, isAuthenticated } = useAuth();
  const { items, subtotal, taxAmount, totalAmount, updateQuantity, removeItem, clearCart } =
    useCart();
  const { data: settings } = useWebsiteSettings();
  const { toast } = useToast();

  const [fulfillmentType, setFulfillmentType] = useState<OrderFulfillmentType>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>('upi_manual');

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');

  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('Chennai');
  const [state, setState] = useState('Tamil Nadu');
  const [postalCode, setPostalCode] = useState('');

  const [upiReference, setUpiReference] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const { data: savedAddresses = [] } = useQuery({
    queryKey: ['customer-addresses', user?.id],
    queryFn: () => customerRepository.getAddresses(user!),
    enabled: Boolean(isAuthenticated && user?.role === 'customer'),
  });

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(user.fullName);
      if (!customerPhone && user.phone) setCustomerPhone(user.phone);
      if (!customerEmail) setCustomerEmail(user.email);
    }
  }, [user, customerName, customerPhone, customerEmail]);

  useEffect(() => {
    const def = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
    if (def && !addressLine1) {
      setAddressLine1(def.addressLine1);
      setAddressLine2(def.addressLine2 || '');
      setCity(def.city);
      setState(def.state);
      setPostalCode(def.postalCode);
    }
  }, [savedAddresses, addressLine1]);

  const placeOrderMut = useMutation({
    mutationFn: () =>
      orderRepository.placeOrder(
        {
          items,
          fulfillmentType,
          paymentMethod,
          customerName,
          customerPhone,
          customerEmail,
          shippingAddress:
            fulfillmentType === 'delivery'
              ? {
                  addressLine1,
                  addressLine2: addressLine2 || undefined,
                  city,
                  state,
                  postalCode,
                }
              : undefined,
          upiReference: paymentMethod === 'upi_manual' ? upiReference : undefined,
          notes: notes || undefined,
        },
        user
      ),
    onSuccess: (order) => {
      clearCart();
      setConfirmedOrder(order);
      toast({
        title: `Order ${order.orderNumber} placed successfully`,
        variant: 'success',
      });
    },
    onError: (e) =>
      toast({
        title: e instanceof Error ? e.message : 'Unable to place order',
        variant: 'error',
      }),
  });

  if (confirmedOrder) {
    return (
      <div className="container max-w-2xl py-14">
        <Card className="border-success/40 shadow-elevated">
          <CardContent className="space-y-6 p-8 sm:p-10 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success ring-4 ring-success/10">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div className="space-y-1.5">
              <Badge variant="success">Order Confirmed</Badge>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">
                Order {confirmedOrder.orderNumber}
              </h1>
              <p className="text-sm text-muted-foreground">
                Thank you, {confirmedOrder.customerName}. Your order has been recorded.
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-border/80 bg-muted/30 p-5 text-left text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fulfillment</span>
                <span className="font-semibold capitalize">{confirmedOrder.fulfillmentType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Method</span>
                <span className="font-semibold uppercase">
                  {confirmedOrder.paymentMethod.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payment Verification Status</span>
                <Badge variant="warning" className="capitalize">
                  {confirmedOrder.paymentStatus}
                </Badge>
              </div>
              {confirmedOrder.upiReference && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Submitted UPI Ref</span>
                  <span className="font-mono font-semibold">{confirmedOrder.upiReference}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border/70 pt-3 text-sm font-bold">
                <span>Order Total (incl. GST)</span>
                <span className="tabular-nums text-secondary">
                  {formatCurrency(confirmedOrder.totalAmount)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              {isAuthenticated && user?.role === 'customer' && (
                <Button asChild variant="secondary">
                  <Link to="/customer/orders">Track Order in Customer Portal</Link>
                </Button>
              )}
              <Button asChild variant="outline">
                <Link
                  to={`/track-order?order=${encodeURIComponent(confirmedOrder.orderNumber)}&phone=${encodeURIComponent(confirmedOrder.customerPhone.replace(/\D/g, '').slice(-4))}`}
                >
                  Track Order Status
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/products">Continue Browsing Hardware</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container py-10 sm:py-14 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-6">
        <div className="space-y-1.5">
          <Badge variant="secondary">Online Store Cart &amp; Checkout</Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Shopping Cart &amp; Order Placement
          </h1>
          <p className="text-sm text-muted-foreground">
            Place delivery or store-pickup orders using Cash, Cash on Delivery, or Manual UPI
            verification.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/products">Browse More Products</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-4 p-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground">
              <ShoppingCart className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold">Your shopping cart is empty</h2>
              <p className="text-sm text-muted-foreground">
                Explore laptops, desktops, printers, and accessories to place an order.
              </p>
            </div>
            <Button asChild variant="secondary">
              <Link to="/products">Explore Product Catalogue</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Cart Items & Checkout Form */}
          <div className="space-y-6 lg:col-span-8">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShoppingBag className="h-4 w-4 text-secondary" />
                  Cart Items ({items.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border/70">
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantId || 'base'}`}
                    className="flex flex-col justify-between gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-mono text-[11px] text-muted-foreground">{item.sku}</p>
                      <Link
                        to={`/products/${item.slug}`}
                        className="font-display font-semibold text-foreground hover:text-secondary"
                      >
                        {item.productName}
                      </Link>
                      {item.variantName && (
                        <p className="text-xs text-muted-foreground">{item.variantName}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(item.unitPrice)} + {item.taxRate}% GST
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center rounded-xl border border-border/80 bg-muted/20 p-0.5">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-lg"
                          onClick={() =>
                            updateQuantity(item.productId, item.variantId, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <span className="w-8 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-lg"
                          onClick={() =>
                            updateQuantity(item.productId, item.variantId, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <span className="w-24 text-right font-display text-sm font-bold tabular-nums">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => removeItem(item.productId, item.variantId)}
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Customer & Fulfillment */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Customer &amp; Fulfillment Details</CardTitle>
                <CardDescription>
                  Choose home/office delivery or store pickup at our Chennai showroom.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('delivery')}
                    className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all ${
                      fulfillmentType === 'delivery'
                        ? 'border-secondary bg-secondary/10 shadow-subtle ring-1 ring-secondary/20'
                        : 'border-border/80 hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                      <Truck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Local Delivery</p>
                      <p className="text-xs text-muted-foreground">Delivered to your address</p>
                    </div>
                  </button>

                  {(settings?.storePickupEnabled ?? true) && (
                    <button
                      type="button"
                      onClick={() => setFulfillmentType('pickup')}
                      className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition-all ${
                        fulfillmentType === 'pickup'
                          ? 'border-secondary bg-secondary/10 shadow-subtle ring-1 ring-secondary/20'
                          : 'border-border/80 hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                        <Store className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Store Pickup</p>
                        <p className="text-xs text-muted-foreground">
                          Collect from SMARTTECH counter
                        </p>
                      </div>
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="chk-name">Full Name *</Label>
                    <Input
                      id="chk-name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      required
                      placeholder="Full Name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="chk-phone">Phone *</Label>
                    <Input
                      id="chk-phone"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      required
                      placeholder="+91 98400 12345"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="chk-email">Email (Optional)</Label>
                    <Input
                      id="chk-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                {fulfillmentType === 'delivery' && (
                  <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold">
                        <MapPin className="h-3.5 w-3.5 text-secondary" />
                        Delivery Address
                      </span>
                      {savedAddresses.length > 0 && (
                        <select
                          aria-label="Select saved address"
                          className="rounded-lg border border-input bg-card px-2.5 py-1 text-xs"
                          onChange={(e) => {
                            const found = savedAddresses.find((a) => a.id === e.target.value);
                            if (found) {
                              setAddressLine1(found.addressLine1);
                              setAddressLine2(found.addressLine2 || '');
                              setCity(found.city);
                              setState(found.state);
                              setPostalCode(found.postalCode);
                            }
                          }}
                        >
                          <option value="">Load saved address...</option>
                          {savedAddresses.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.label} — {a.addressLine1}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="chk-addr1">Address Line 1 *</Label>
                        <Input
                          id="chk-addr1"
                          value={addressLine1}
                          onChange={(e) => setAddressLine1(e.target.value)}
                          placeholder="Door No, Street, Area"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="chk-city">City *</Label>
                        <Input
                          id="chk-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="chk-pin">PIN Code *</Label>
                        <Input
                          id="chk-pin"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="600002"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="chk-notes">Order / GST Billing Notes (Optional)</Label>
                  <Textarea
                    id="chk-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="GSTIN for B2B billing or delivery timing instructions..."
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Payment Selection (NO GATEWAY) & Order Summary */}
          <div className="space-y-6 lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payment Method</CardTitle>
                <CardDescription>
                  No automated payment gateway — payments are manually verified or settled on
                  delivery/pickup.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {[
                  {
                    id: 'upi_manual' as const,
                    label: 'UPI (Manual Verification)',
                    desc: 'Pay via UPI ID & submit transaction reference for staff confirmation',
                  },
                  ...((settings?.codEnabled ?? true)
                    ? [
                        {
                          id: 'cod' as const,
                          label: 'Cash on Delivery (COD)',
                          desc: 'Pay cash or UPI when hardware is delivered',
                        },
                      ]
                    : []),
                  {
                    id: 'in_store' as const,
                    label: 'In-Store Counter Payment',
                    desc: 'Pay at SMARTTECH showroom during pickup',
                  },
                  {
                    id: 'cash' as const,
                    label: 'Cash Payment',
                    desc: 'Direct cash settlement with receipt',
                  },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-xs transition-all ${
                      paymentMethod === opt.id
                        ? 'border-secondary bg-secondary/10 shadow-subtle'
                        : 'border-border/80 hover:bg-muted/35'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={opt.id}
                      checked={paymentMethod === opt.id}
                      onChange={() => setPaymentMethod(opt.id)}
                      className="mt-0.5 accent-secondary"
                    />
                    <div>
                      <p className="font-semibold text-foreground">{opt.label}</p>
                      <p className="mt-0.5 text-muted-foreground">{opt.desc}</p>
                    </div>
                  </label>
                ))}

                {paymentMethod === 'upi_manual' && (
                  <div className="space-y-3 rounded-xl border border-secondary/30 bg-secondary/5 p-3.5 text-xs">
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-border/70 bg-white p-3 text-slate-900">
                      {settings?.upiQrUrl ? (
                        <img
                          src={settings.upiQrUrl}
                          alt="Business UPI QR Code"
                          className="h-28 w-28 object-contain"
                        />
                      ) : (
                        <QrCodeSvg
                          value={`upi://pay?pa=${encodeURIComponent(settings?.upiId || 'smarttech.store@upi')}&pn=${encodeURIComponent(settings?.businessName || 'SMARTTECH')}&am=${totalAmount.toFixed(2)}&cu=INR`}
                          size={104}
                        />
                      )}
                      <p className="text-[11px] font-medium text-slate-600">
                        Scan with any UPI app ({formatCurrency(totalAmount)})
                      </p>
                    </div>
                    <p className="font-semibold text-foreground">
                      Business UPI ID:{' '}
                      <span className="font-mono text-secondary">
                        {settings?.upiId || 'smarttech.store@upi'}
                      </span>
                    </p>
                    <p className="leading-relaxed text-muted-foreground">
                      After transferring, enter your 12-digit UTR / UPI reference below. Payment
                      remains <strong>Pending</strong> until verified by staff.
                    </p>
                    <div className="space-y-1">
                      <Label htmlFor="chk-upi-ref" className="text-xs">
                        UPI Transaction Reference (Optional now)
                      </Label>
                      <Input
                        id="chk-upi-ref"
                        value={upiReference}
                        onChange={(e) => setUpiReference(e.target.value)}
                        placeholder="e.g., 434411229900"
                        className="font-mono"
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-elevated">
              <CardHeader>
                <CardTitle className="text-base">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Taxable Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Estimated GST</span>
                  <span className="tabular-nums">{formatCurrency(taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-border/70 pt-3 font-display text-base font-bold">
                  <span>Order Total</span>
                  <span className="tabular-nums text-secondary">
                    {formatCurrency(totalAmount)}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  disabled={
                    placeOrderMut.isPending ||
                    !customerName.trim() ||
                    !customerPhone.trim() ||
                    (fulfillmentType === 'delivery' && !addressLine1.trim())
                  }
                  onClick={() => placeOrderMut.mutate()}
                >
                  {placeOrderMut.isPending ? 'Placing Order...' : 'Place Order'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
