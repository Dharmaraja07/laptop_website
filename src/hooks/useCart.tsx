import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { orderRepository } from '@/repositories/orderRepository';
import type { Product } from '@/types/domain';
import type { CartItem } from '@/types/erp';

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  addItem: (product: Product, variantId?: string, quantity?: number) => void;
  updateQuantity: (productId: string, variantId: string | undefined, quantity: number) => void;
  removeItem: (productId: string, variantId?: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    void orderRepository.loadCart(user).then((loaded) => {
      if (mounted) {
        setItems(loaded);
        setHydrated(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, [user]);

  const persist = (next: CartItem[]) => {
    setItems(next);
    if (hydrated) {
      void orderRepository.saveCart(next, user);
    }
  };

  const addItem = (product: Product, variantId?: string, quantity = 1) => {
    const variant = product.variants?.find((v) => v.id === variantId);
    const sku = variant?.sku ?? product.sku;
    const unitPrice = variant?.priceOverride ?? product.basePrice;
    const maxStock = variant?.stockQuantity ?? product.stockQuantity;
    const primaryImg = product.images.find((i) => i.isPrimary) ?? product.images[0];

    const idx = items.findIndex(
      (it) => it.productId === product.id && (it.variantId ?? '') === (variantId ?? '')
    );

    if (idx >= 0) {
      const next = items.map((it, i) =>
        i === idx
          ? { ...it, quantity: Math.min(Math.max(1, maxStock), it.quantity + quantity) }
          : it
      );
      persist(next);
    } else {
      persist([
        ...items,
        {
          productId: product.id,
          variantId,
          sku,
          slug: product.slug,
          productName: product.name.en,
          variantName: variant?.variantName,
          unitPrice,
          taxRate: product.taxRate,
          quantity: Math.max(1, Math.min(quantity, Math.max(1, maxStock))),
          maxStock,
          imageUrl: primaryImg?.url,
        },
      ]);
    }
  };

  const updateQuantity = (productId: string, variantId: string | undefined, quantity: number) => {
    if (quantity <= 0) {
      removeItem(productId, variantId);
      return;
    }
    const next = items.map((it) =>
      it.productId === productId && (it.variantId ?? '') === (variantId ?? '')
        ? { ...it, quantity: Math.min(Math.max(1, it.maxStock || 99), quantity) }
        : it
    );
    persist(next);
  };

  const removeItem = (productId: string, variantId?: string) => {
    const next = items.filter(
      (it) => !(it.productId === productId && (it.variantId ?? '') === (variantId ?? ''))
    );
    persist(next);
  };

  const clearCart = () => {
    persist([]);
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let taxAmount = 0;
    let totalCount = 0;
    for (const it of items) {
      const lineSub = Math.round(it.quantity * it.unitPrice * 100) / 100;
      const lineTax = Math.round(lineSub * (it.taxRate / 100) * 100) / 100;
      subtotal = Math.round((subtotal + lineSub) * 100) / 100;
      taxAmount = Math.round((taxAmount + lineTax) * 100) / 100;
      totalCount += it.quantity;
    }
    return {
      totalCount,
      subtotal,
      taxAmount,
      totalAmount: Math.round((subtotal + taxAmount) * 100) / 100,
    };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        ...totals,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
