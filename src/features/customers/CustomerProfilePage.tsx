import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { setAppLocale } from '@/i18n';
import { useToast } from '@/hooks/useToast';
import { customerRepository } from '@/repositories/customerRepository';
import {
  customerAddressSchema,
  customerProfileSchema,
  type CustomerAddressInput,
  type CustomerProfileInput,
} from '@/schemas/auth';

export function CustomerProfilePage() {
  const { user, updateLocalUser } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAddressForm, setShowAddressForm] = useState(false);

  const { data: customerProfile } = useQuery({
    queryKey: ['customer-profile', user?.id],
    queryFn: () => customerRepository.getCustomerProfile(user!),
    enabled: Boolean(user),
  });

  const { data: addresses = [] } = useQuery({
    queryKey: ['customer-addresses', user?.id],
    queryFn: () => customerRepository.getAddresses(user!),
    enabled: Boolean(user),
  });

  const profileForm = useForm<CustomerProfileInput>({
    resolver: zodResolver(customerProfileSchema),
    defaultValues: {
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      alternatePhone: '',
      companyName: '',
      gstNumber: '',
      preferredLocale: user?.preferredLocale || 'en',
    },
  });

  useEffect(() => {
    if (customerProfile && user) {
      profileForm.reset({
        fullName: customerProfile.fullName,
        phone: customerProfile.phone,
        alternatePhone: customerProfile.alternatePhone || '',
        companyName: customerProfile.companyName || '',
        gstNumber: customerProfile.gstNumber || '',
        preferredLocale: user.preferredLocale,
      });
    }
  }, [customerProfile, user, profileForm]);

  const addressForm = useForm<CustomerAddressInput>({
    resolver: zodResolver(customerAddressSchema),
    defaultValues: {
      label: 'Home',
      addressLine1: '',
      addressLine2: '',
      city: 'Chennai',
      state: 'Tamil Nadu',
      postalCode: '',
      country: 'India',
      isDefault: false,
    },
  });

  const saveProfileMutation = useMutation({
    mutationFn: (values: CustomerProfileInput) =>
      customerRepository.updateCustomerProfile(user!, values),
    onSuccess: (updated, values) => {
      queryClient.setQueryData(['customer-profile', user?.id], updated);
      if (user) {
        updateLocalUser({
          ...user,
          fullName: updated.fullName,
          phone: updated.phone,
          preferredLocale: values.preferredLocale,
        });
      }
      setAppLocale(values.preferredLocale);
      toast({ title: 'Profile updated successfully', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: err instanceof Error ? err.message : 'Unable to save profile',
        variant: 'error',
      });
    },
  });

  const addAddressMutation = useMutation({
    mutationFn: (values: CustomerAddressInput) => customerRepository.addAddress(user!, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-addresses', user?.id] });
      addressForm.reset();
      setShowAddressForm(false);
      toast({ title: 'Address added', variant: 'success' });
    },
  });

  const deleteAddressMutation = useMutation({
    mutationFn: (id: string) => customerRepository.deleteAddress(user!, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['customer-addresses', user?.id] });
      toast({ title: 'Address removed', variant: 'default' });
    },
  });

  return (
    <div className="space-y-6">
      {/* Profile Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Personal &amp; Billing Contact Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={profileForm.handleSubmit((v) => saveProfileMutation.mutate(v))}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">Full Name</Label>
                <Input id="prof-name" {...profileForm.register('fullName')} />
                {profileForm.formState.errors.fullName && (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-phone">Primary Phone</Label>
                <Input id="prof-phone" {...profileForm.register('phone')} />
                {profileForm.formState.errors.phone && (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.phone.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prof-alt">Alternate Phone</Label>
                <Input id="prof-alt" {...profileForm.register('alternatePhone')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-company">Company / Organization</Label>
                <Input id="prof-company" {...profileForm.register('companyName')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-gst">GSTIN (Optional)</Label>
                <Input
                  id="prof-gst"
                  {...profileForm.register('gstNumber')}
                  className="font-mono uppercase"
                  placeholder="33AABCF9012K1Z1"
                />
                {profileForm.formState.errors.gstNumber && (
                  <p className="text-xs text-destructive">
                    {profileForm.formState.errors.gstNumber.message}
                  </p>
                )}
              </div>
            </div>

            <div className="max-w-xs space-y-1.5">
              <Label>Preferred Language</Label>
              <Controller
                control={profileForm.control}
                name="preferredLocale"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="ta">தமிழ் (Tamil)</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <Button type="submit" variant="secondary" disabled={saveProfileMutation.isPending}>
              {saveProfileMutation.isPending ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Address Book */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <MapPin className="h-4 w-4 text-secondary" />
            Saved Addresses ({addresses.length})
          </CardTitle>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowAddressForm((prev) => !prev)}
          >
            <Plus className="h-4 w-4" />
            Add Address
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showAddressForm && (
            <form
              onSubmit={addressForm.handleSubmit((v) => addAddressMutation.mutate(v))}
              className="space-y-4 rounded-xl border border-border/80 bg-muted/25 p-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="addr-label">Label</Label>
                  <Input id="addr-label" {...addressForm.register('label')} placeholder="Home / Office" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addr-pin">Postal Code</Label>
                  <Input id="addr-pin" {...addressForm.register('postalCode')} placeholder="600002" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="addr-line1">Address Line 1</Label>
                <Input id="addr-line1" {...addressForm.register('addressLine1')} />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="addr-city">City</Label>
                  <Input id="addr-city" {...addressForm.register('city')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addr-state">State</Label>
                  <Input id="addr-state" {...addressForm.register('state')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addr-country">Country</Label>
                  <Input id="addr-country" {...addressForm.register('country')} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Controller
                  control={addressForm.control}
                  name="isDefault"
                  render={({ field }) => (
                    <Checkbox
                      id="addr-default"
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                    />
                  )}
                />
                <Label htmlFor="addr-default" className="font-normal">
                  Set as default delivery address
                </Label>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowAddressForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="secondary">
                  Save Address
                </Button>
              </div>
            </form>
          )}

          {addresses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No addresses saved yet.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex items-start justify-between rounded-xl border border-border/80 bg-muted/15 p-4"
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{addr.label}</span>
                      {addr.isDefault && <Badge variant="secondary">Default</Badge>}
                    </div>
                    <p className="text-muted-foreground">{addr.addressLine1}</p>
                    {addr.addressLine2 && (
                      <p className="text-muted-foreground">{addr.addressLine2}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {addr.city}, {addr.state} — {addr.postalCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAddressMutation.mutate(addr.id)}
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                    aria-label={`Delete ${addr.label} address`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
