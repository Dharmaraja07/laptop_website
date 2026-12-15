import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Heart, Laptop, Plus, Trash2, Wrench } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useLocaleText, useProducts } from '@/hooks/usePublicData';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import { customerDeviceSchema, type CustomerDeviceInput } from '@/schemas/auth';
import type { CustomerDevice } from '@/types/auth';
import { formatCurrency, formatDate } from '@/utils/format';

export function CustomerDevicesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { pick } = useLocaleText();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editingDevice, setEditingDevice] = useState<CustomerDevice | null>(null);

  const { data: devices = [] } = useQuery({
    queryKey: ['customer-devices', user?.id],
    queryFn: () => customerRepository.getDevices(user!),
    enabled: Boolean(user),
  });

  const { data: wishlistIds = [] } = useQuery({
    queryKey: ['wishlist-ids', user?.id || 'guest'],
    queryFn: () => customerRepository.getWishlistIds(user),
    enabled: Boolean(user),
  });

  const { data: allProducts = [] } = useProducts();
  const wishlistedProducts = allProducts.filter((p) => wishlistIds.includes(p.id));

  const form = useForm<CustomerDeviceInput>({
    resolver: zodResolver(customerDeviceSchema),
    defaultValues: {
      deviceCategory: 'laptop',
      brand: '',
      model: '',
      serialNumber: '',
      physicalCondition: '',
    },
  });

  const addMutation = useMutation({
    mutationFn: (values: CustomerDeviceInput) =>
      editingDevice
        ? customerRepository.updateDevice(user!, editingDevice.id, values)
        : customerRepository.registerDevice(user!, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-devices', user?.id] });
      form.reset({
        deviceCategory: 'laptop',
        brand: '',
        model: '',
        serialNumber: '',
        physicalCondition: '',
      });
      setEditingDevice(null);
      setShowAdd(false);
      toast({
        title: editingDevice ? 'Device details updated' : 'Device registered to your account',
        variant: 'success',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => customerRepository.deleteDevice(user!, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-devices', user?.id] });
      toast({ title: 'Device removed', variant: 'default' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Unable to delete', variant: 'error' }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold sm:text-xl">Registered Devices</h2>
          <p className="text-sm text-muted-foreground">
            Track serial numbers and request rapid repairs for your laptops, desktops, and printers.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setEditingDevice(null);
            form.reset({
              deviceCategory: 'laptop',
              brand: '',
              model: '',
              serialNumber: '',
              physicalCondition: '',
            });
            setShowAdd((p) => !p);
          }}
        >
          <Plus className="h-4 w-4" />
          Register Device
        </Button>
      </div>

      {showAdd && (
        <Card className="border-secondary/30 shadow-elevated">
          <CardHeader>
            <CardTitle className="text-base">
              {editingDevice ? 'Edit Registered Hardware' : 'Register New Hardware'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit((v) => addMutation.mutate(v))}
              className="grid gap-4 sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label>Device Category</Label>
                <Controller
                  control={form.control}
                  name="deviceCategory"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="laptop">Laptop</SelectItem>
                        <SelectItem value="desktop">Desktop</SelectItem>
                        <SelectItem value="printer">Printer</SelectItem>
                        <SelectItem value="monitor">Monitor</SelectItem>
                        <SelectItem value="networking">Networking</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-brand">Brand</Label>
                <Input id="dev-brand" {...form.register('brand')} placeholder="Lenovo / Dell / HP" />
                {form.formState.errors.brand && (
                  <p className="text-xs text-destructive">{form.formState.errors.brand.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-model">Model</Label>
                <Input id="dev-model" {...form.register('model')} placeholder="ThinkPad T14 Gen 4" />
                {form.formState.errors.model && (
                  <p className="text-xs text-destructive">{form.formState.errors.model.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dev-serial">Serial Number (Optional)</Label>
                <Input id="dev-serial" {...form.register('serialNumber')} placeholder="SN-882190" />
              </div>

              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary">
                  Save Device
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {devices.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No devices registered yet. Click &ldquo;Register Device&rdquo; above to add one.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {devices.map((dev) => (
            <Card key={dev.id} className="transition-all hover:border-secondary/35 hover:shadow-elevated">
              <CardContent className="space-y-3.5 p-5">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="capitalize">
                    <Laptop className="mr-1 h-3 w-3 text-secondary" />
                    {dev.deviceCategory}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground mr-1">
                      Added {formatDate(dev.createdAt)}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`Edit ${dev.model}`}
                      onClick={() => {
                        setEditingDevice(dev);
                        form.reset({
                          deviceCategory: dev.deviceCategory,
                          brand: dev.brand,
                          model: dev.model,
                          serialNumber: dev.serialNumber || '',
                          physicalCondition: dev.physicalCondition || '',
                        });
                        setShowAdd(true);
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      aria-label={`Delete ${dev.model}`}
                      onClick={() => deleteMutation.mutate(dev.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div>
                  <h3 className="font-display font-semibold text-foreground">
                    {dev.brand} {dev.model}
                  </h3>
                  {dev.serialNumber && (
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      S/N: {dev.serialNumber}
                    </p>
                  )}
                </div>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link
                    to={`/book-service?device=${dev.deviceCategory}&brand=${encodeURIComponent(dev.brand)}&model=${encodeURIComponent(dev.model)}&serial=${encodeURIComponent(dev.serialNumber || '')}`}
                  >
                    <Wrench className="h-3.5 w-3.5 text-secondary" />
                    Book Repair for This Device
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Saved Wishlist */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Heart className="h-4 w-4 text-secondary" />
            Saved Wishlist ({wishlistedProducts.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {wishlistedProducts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No saved hardware items yet. Click the heart icon on any product to bookmark it.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {wishlistedProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/products/${p.slug}`}
                      className="block truncate font-semibold hover:text-secondary"
                    >
                      {pick(p.name)}
                    </Link>
                    <p className="font-mono text-muted-foreground">{formatCurrency(p.basePrice)}</p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/products/${p.slug}`}>View</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
