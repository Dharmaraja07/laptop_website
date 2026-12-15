import { requireSupabase } from '@/lib/supabase';
import { notificationRepository } from '@/repositories/notificationRepository';
import { serviceCenterRepository } from '@/repositories/serviceCenterRepository';
import type {
  CustomerAddressInput,
  CustomerDeviceInput,
  CustomerProfileInput,
  SupportRequestInput,
} from '@/schemas/auth';
import type {
  CustomerAddress,
  CustomerDevice,
  CustomerInvoiceRecord,
  CustomerProfile,
  CustomerServiceRecord,
  CustomerSupportRequest,
  UserProfile,
} from '@/types/auth';
import type { ServiceTicketDetail } from '@/types/service';

function requireCustomerId(user: UserProfile): string {
  if (!user.customerId) {
    throw new Error('Customer record not linked to this profile');
  }
  return user.customerId;
}

export const customerRepository = {
  async getCustomerProfile(user: UserProfile): Promise<CustomerProfile> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customers')
      .select('*')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (error) throw new Error(`Unable to load customer profile: ${error.message}`);
    if (!data) {
      return {
        id: user.customerId || user.id,
        profileId: user.id,
        customerCode: user.customerCode || '',
        fullName: user.fullName,
        email: user.email,
        phone: user.phone || '',
      };
    }

    return {
      id: data.id,
      profileId: user.id,
      customerCode: data.customer_code,
      fullName: data.full_name,
      email: data.email || user.email,
      phone: data.phone,
      alternatePhone: data.alternate_phone || undefined,
      companyName: data.company_name || undefined,
      gstNumber: data.gst_number || undefined,
    };
  },

  async updateCustomerProfile(
    user: UserProfile,
    input: CustomerProfileInput
  ): Promise<CustomerProfile> {
    const client = requireSupabase();
    const { error: profileErr } = await client
      .from('profiles')
      .update({
        full_name: input.fullName,
        phone: input.phone,
        preferred_locale: input.preferredLocale,
      })
      .eq('id', user.id);

    if (profileErr) throw new Error(profileErr.message);

    const { data, error: custErr } = await client
      .from('customers')
      .update({
        full_name: input.fullName,
        phone: input.phone,
        alternate_phone: input.alternatePhone || null,
        company_name: input.companyName || null,
        gst_number: input.gstNumber || null,
      })
      .eq('profile_id', user.id)
      .select('*')
      .single();

    if (custErr) throw new Error(custErr.message);

    return {
      id: data.id,
      profileId: user.id,
      customerCode: data.customer_code,
      fullName: data.full_name,
      email: data.email || user.email,
      phone: data.phone,
      alternatePhone: data.alternate_phone || undefined,
      companyName: data.company_name || undefined,
      gstNumber: data.gst_number || undefined,
    };
  },

  async getAddresses(user: UserProfile): Promise<CustomerAddress[]> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_addresses')
      .select('*')
      .eq('customer_id', customerId)
      .order('is_default', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      label: row.label,
      addressLine1: row.address_line1,
      addressLine2: row.address_line2 || undefined,
      city: row.city,
      state: row.state,
      postalCode: row.postal_code,
      country: row.country,
      isDefault: Boolean(row.is_default),
    }));
  },

  async addAddress(user: UserProfile, input: CustomerAddressInput): Promise<CustomerAddress> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();

    if (input.isDefault) {
      await client
        .from('customer_addresses')
        .update({ is_default: false })
        .eq('customer_id', customerId);
    }
    const { data, error } = await client
      .from('customer_addresses')
      .insert({
        customer_id: customerId,
        label: input.label,
        address_line1: input.addressLine1,
        address_line2: input.addressLine2 || null,
        city: input.city,
        state: input.state,
        postal_code: input.postalCode,
        country: input.country,
        is_default: input.isDefault,
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return {
      id: data.id,
      customerId: data.customer_id,
      label: data.label,
      addressLine1: data.address_line1,
      addressLine2: data.address_line2 || undefined,
      city: data.city,
      state: data.state,
      postalCode: data.postal_code,
      country: data.country,
      isDefault: Boolean(data.is_default),
    };
  },

  async deleteAddress(user: UserProfile, addressId: string): Promise<void> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { error } = await client
      .from('customer_addresses')
      .delete()
      .eq('id', addressId)
      .eq('customer_id', customerId);
    if (error) throw new Error(error.message);
  },

  async getDevices(user: UserProfile): Promise<CustomerDevice[]> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_devices')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      deviceCategory: row.device_category,
      brand: row.brand,
      model: row.model,
      serialNumber: row.serial_number || undefined,
      accessoriesReceived: row.accessories_received || undefined,
      physicalCondition: row.physical_condition || undefined,
      createdAt: row.created_at,
    }));
  },

  async registerDevice(user: UserProfile, input: CustomerDeviceInput): Promise<CustomerDevice> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_devices')
      .insert({
        customer_id: customerId,
        device_category: input.deviceCategory,
        brand: input.brand,
        model: input.model,
        serial_number: input.serialNumber || null,
        physical_condition: input.physicalCondition || null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      customerId: data.customer_id,
      deviceCategory: data.device_category,
      brand: data.brand,
      model: data.model,
      serialNumber: data.serial_number || undefined,
      physicalCondition: data.physical_condition || undefined,
      createdAt: data.created_at,
    };
  },

  async updateDevice(
    user: UserProfile,
    deviceId: string,
    input: CustomerDeviceInput
  ): Promise<CustomerDevice> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_devices')
      .update({
        device_category: input.deviceCategory,
        brand: input.brand,
        model: input.model,
        serial_number: input.serialNumber || null,
        physical_condition: input.physicalCondition || null,
      })
      .eq('id', deviceId)
      .eq('customer_id', customerId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      customerId: data.customer_id,
      deviceCategory: data.device_category,
      brand: data.brand,
      model: data.model,
      serialNumber: data.serial_number || undefined,
      physicalCondition: data.physical_condition || undefined,
      createdAt: data.created_at,
    };
  },

  async deleteDevice(user: UserProfile, deviceId: string): Promise<void> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { error } = await client
      .from('service_devices')
      .delete()
      .eq('id', deviceId)
      .eq('customer_id', customerId);
    if (error) {
      throw new Error(
        'Unable to delete device (it may be linked to an existing service repair ticket).'
      );
    }
  },

  async getServiceHistory(user: UserProfile): Promise<CustomerServiceRecord[]> {
    const customerId = requireCustomerId(user);
    const tickets: ServiceTicketDetail[] = await serviceCenterRepository.listTickets({ customerId });
    const statuses = await serviceCenterRepository.getStatuses();

    return tickets.map((row) => {
      const statusObj = statuses.find((s) => s.code === row.statusCode);
      return {
        id: row.id,
        customerId: row.customerId || customerId,
        ticketNumber: row.ticketNumber,
        trackingToken: row.trackingToken,
        deviceSummary: `${row.device.brand} ${row.device.model}`.trim(),
        reportedIssue: row.reportedIssue,
        statusCode: row.statusCode,
        statusLabel: statusObj?.label.en || row.statusCode,
        estimateAmount: row.estimate?.finalAmount,
        estimateStatus:
          row.estimate?.approvalStatus === 'revised' ? 'pending' : row.estimate?.approvalStatus,
        warrantyNumber: row.warranty?.warrantyNumber,
        warrantyExpiry: row.warranty?.expiryDate,
        createdAt: row.createdAt,
      };
    });
  },

  async getInvoices(user: UserProfile): Promise<CustomerInvoiceRecord[]> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { data, error } = await client
      .from('invoices')
      .select(
        `
        id,
        customer_id,
        invoice_number,
        issued_at,
        status,
        sales:sale_id ( sale_number, total_amount, paid_amount )
      `
      )
      .eq('customer_id', customerId)
      .order('issued_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => {
      const sale = Array.isArray(row.sales) ? row.sales[0] : row.sales;
      return {
        id: row.id,
        customerId: row.customer_id,
        invoiceNumber: row.invoice_number,
        saleNumber: sale?.sale_number || row.invoice_number,
        issuedAt: row.issued_at,
        totalAmount: Number(sale?.total_amount ?? 0),
        paidAmount: Number(sale?.paid_amount ?? 0),
        status: row.status,
        itemsSummary: 'Hardware & Service Order',
      };
    });
  },

  async getSupportRequests(user: UserProfile): Promise<CustomerSupportRequest[]> {
    const customerId = requireCustomerId(user);
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_support_requests')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      ticketCode: row.ticket_code,
      subject: row.subject,
      category: row.category,
      priority: row.priority,
      message: row.message,
      status: row.status,
      staffReply: row.staff_reply || undefined,
      createdAt: row.created_at,
    }));
  },

  async createSupportRequest(
    user: UserProfile,
    input: SupportRequestInput
  ): Promise<CustomerSupportRequest> {
    const customerId = requireCustomerId(user);
    const ticketCode = `SUP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const client = requireSupabase();

    const { data, error } = await client
      .from('customer_support_requests')
      .insert({
        ticket_code: ticketCode,
        customer_id: customerId,
        subject: input.subject,
        category: input.category,
        priority: input.priority,
        message: input.message,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      customerId: data.customer_id,
      ticketCode: data.ticket_code,
      subject: data.subject,
      category: data.category,
      priority: data.priority,
      message: data.message,
      status: data.status,
      createdAt: data.created_at,
    };
  },

  async listAllSupportRequests(): Promise<
    Array<CustomerSupportRequest & { customerName?: string }>
  > {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_support_requests')
      .select('*, customers ( full_name )')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load support tickets: ${error.message}`);
    return (data ?? []).map((row) => {
      const cust = Array.isArray(row.customers) ? row.customers[0] : row.customers;
      return {
        id: row.id,
        customerId: row.customer_id,
        customerName: cust?.full_name || undefined,
        ticketCode: row.ticket_code,
        subject: row.subject,
        category: row.category,
        priority: row.priority,
        message: row.message,
        status: row.status,
        staffReply: row.staff_reply || undefined,
        createdAt: row.created_at,
      };
    });
  },

  async replySupportRequest(
    id: string,
    status: CustomerSupportRequest['status'],
    staffReply: string,
    actor: UserProfile
  ): Promise<CustomerSupportRequest> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_support_requests')
      .update({ status, staff_reply: staffReply })
      .eq('id', id)
      .select('*, customers ( profile_id )')
      .single();
    if (error) throw new Error(error.message);

    const cust = Array.isArray(data.customers) ? data.customers[0] : data.customers;
    if (cust?.profile_id) {
      await notificationRepository
        .createNotification({
          recipientProfileId: cust.profile_id,
          title: `Support Ticket ${data.ticket_code} Updated`,
          body: staffReply || `Status changed to ${status} by ${actor.fullName}`,
          type: 'info',
          link: '/customer/orders',
          entityType: 'support_request',
          entityId: data.id,
        })
        .catch(() => {});
    }
    return {
      id: data.id,
      customerId: data.customer_id,
      ticketCode: data.ticket_code,
      subject: data.subject,
      category: data.category,
      priority: data.priority,
      message: data.message,
      status: data.status,
      staffReply: data.staff_reply || undefined,
      createdAt: data.created_at,
    };
  },

  async getWishlistIds(user?: UserProfile | null): Promise<string[]> {
    if (!user?.customerId) return [];
    const client = requireSupabase();
    const { data, error } = await client
      .from('customer_wishlists')
      .select('product_id')
      .eq('customer_id', user.customerId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => String(r.product_id));
  },

  async toggleWishlist(productId: string, user?: UserProfile | null): Promise<string[]> {
    if (!user?.customerId) {
      throw new Error('Sign in as a customer to save items to your wishlist');
    }
    const client = requireSupabase();
    const { data: existing } = await client
      .from('customer_wishlists')
      .select('id')
      .eq('customer_id', user.customerId)
      .eq('product_id', productId)
      .maybeSingle();
    if (existing) {
      await client.from('customer_wishlists').delete().eq('id', existing.id);
    } else {
      await client
        .from('customer_wishlists')
        .insert({ customer_id: user.customerId, product_id: productId });
    }
    return this.getWishlistIds(user);
  },
};
