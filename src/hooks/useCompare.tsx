import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Product } from '@/types/domain';
import { useToast } from './useToast';

interface CompareContextValue {
  items: Product[];
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  toggleCompare: (product: Product) => void;
  removeCompare: (productId: string) => void;
  clearCompare: () => void;
  isCompared: (productId: string) => boolean;
}

const CompareContext = createContext<CompareContextValue | undefined>(undefined);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Product[]>([]);
  const [isOpen, setOpen] = useState(false);
  const { toast } = useToast();

  const isCompared = (productId: string) => items.some((p) => p.id === productId);

  const toggleCompare = (product: Product) => {
    setItems((prev) => {
      if (prev.some((p) => p.id === product.id)) {
        return prev.filter((p) => p.id !== product.id);
      }
      if (prev.length >= 3) {
        toast({
          title: 'Comparison limit reached',
          description: 'You can compare up to 3 hardware products side-by-side.',
          variant: 'warning',
        });
        return prev;
      }
      return [...prev, product];
    });
  };

  const removeCompare = (productId: string) => {
    setItems((prev) => prev.filter((p) => p.id !== productId));
  };

  const clearCompare = () => {
    setItems([]);
    setOpen(false);
  };

  return (
    <CompareContext.Provider
      value={{ items, isOpen, setOpen, toggleCompare, removeCompare, clearCompare, isCompared }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}
