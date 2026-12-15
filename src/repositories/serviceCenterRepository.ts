import { SERVICE_WORKFLOW_STEPS } from '@/data/cmsSeed';
import { requireSupabase } from '@/lib/supabase';
import type { ServiceBookingInput } from '@/schemas/public';
import type {
  CustomServiceStatusInput,
  ServiceDiagnosisInput,
  ServiceEstimateFormInput,
  ServiceWarrantyInput,
  WarrantyClaimInput,
} from '@/schemas/service';
import type { UserProfile } from '@/types/auth';
import type { TrackedServiceTicket } from '@/types/domain';
import type {
  ConfigurableServiceStatus,
  ServiceTechnician,
  ServiceTicketDetail,
  TicketPriority,
  WarrantyClaim,
} from '@/types/service';

export interface SparePartCatalogItem {
  id: string;
  sku: string;
  name: string;
  unitPrice: number;
  stockQuantity: number;
}

const DEFAULT_STATUSES: ConfigurableServiceStatus[] = SERVICE_WORKFLOW_STEPS.map((step) => ({
  id: `status-${step.code}`,
  code: step.code,
  label: step.label,
  colorToken: step.colorToken,
  sortOrder: step.step,
  isTerminal: step.code === 'delivered' || step.code === 'cancelled',
  isSystem: true,
}));

export const serviceCenterRepository = {
  async getStatuses(): Promise<ConfigurableServiceStatus[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_statuses')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw new Error(`Unable to load service statuses: ${error.message}`);
    if (!data || data.length === 0) return DEFAULT_STATUSES;
    return data.map((row) => ({
      id: row.id,
      code: row.code,
      label: { en: row.label_en, ta: row.label_ta },
      colorToken: row.color_token,
      sortOrder: row.sort_order,
      isTerminal: Boolean(row.is_terminal),
      isSystem: Boolean(row.is_system),
    }));
  },

  async createCustomStatus(input: CustomServiceStatusInput): Promise<ConfigurableServiceStatus> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_statuses')
      .insert({
        code: input.code,
        label_en: input.labelEn,
        label_ta: input.labelTa,
        color_token: input.colorToken,
        sort_order: input.sortOrder,
        is_terminal: input.isTerminal,
        is_system: false,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return {
      id: data.id,
      code: data.code,
      label: { en: data.label_en, ta: data.label_ta },
      colorToken: data.color_token,
      sortOrder: data.sort_order,
      isTerminal: Boolean(data.is_terminal),
      isSystem: false,
    };
  },

  async deleteCustomStatus(statusId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('service_statuses')
      .delete()
      .eq('id', statusId)
      .eq('is_system', false);
    if (error) throw new Error(error.message);
  },

  async getTechnicians(): Promise<ServiceTechnician[]> {
    const client = requireSupabase();
    const [profilesRes, tickets, statuses] = await Promise.all([
      client
        .from('profiles')
        .select('id, full_name, email, phone, is_active, roles:role_id ( slug, name )')
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('full_name', { ascending: true }),
      this.listTickets(),
      this.getStatuses(),
    ]);

    if (profilesRes.error) {
      throw new Error(`Unable to load technicians: ${profilesRes.error.message}`);
    }

    const terminalCodes = new Set(statuses.filter((s) => s.isTerminal).map((s) => s.code));
    const assignableRoles = new Set(['technician', 'manager', 'admin', 'super_admin']);

    const staffProfiles = (profilesRes.data ?? []).filter((row) => {
      const r = Array.isArray(row.roles) ? row.roles[0] : row.roles;
      return assignableRoles.has(String(r?.slug || ''));
    });

    // Put dedicated technicians first, then managers/admins
    staffProfiles.sort((a, b) => {
      const ra = (Array.isArray(a.roles) ? a.roles[0] : a.roles)?.slug;
      const rb = (Array.isArray(b.roles) ? b.roles[0] : b.roles)?.slug;
      if (ra === 'technician' && rb !== 'technician') return -1;
      if (ra !== 'technician' && rb === 'technician') return 1;
      return String(a.full_name).localeCompare(String(b.full_name));
    });

    return staffProfiles.map((row) => {
      const r = Array.isArray(row.roles) ? row.roles[0] : row.roles;
      return {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone || '',
        specialization: r?.name || 'Service Technician',
        activeTicketsCount: tickets.filter(
          (t) => t.assignedTechnicianId === row.id && !terminalCodes.has(t.statusCode)
        ).length,
      };
    });
  },

  async getSparePartsCatalog(): Promise<SparePartCatalogItem[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('products')
      .select('id, sku, name_en, base_price, inventory(quantity_on_hand, quantity_reserved)')
      .eq('is_active', true);
    if (error) throw new Error(`Unable to load spare parts catalog: ${error.message}`);
    return (data ?? []).map((row) => {
      const invList = Array.isArray(row.inventory) ? row.inventory : [];
      const totalAvail = invList.reduce(
        (sum, inv) =>
          sum + Math.max(0, (inv.quantity_on_hand ?? 0) - (inv.quantity_reserved ?? 0)),
        0
      );
      return {
        id: row.id,
        sku: row.sku,
        name: row.name_en,
        unitPrice: Number(row.base_price),
        stockQuantity: totalAvail,
      };
    });
  },

  async listTickets(filter?: {
    technicianId?: string;
    customerId?: string;
  }): Promise<ServiceTicketDetail[]> {
    const client = requireSupabase();
    let query = client
      .from('service_requests')
      .select(
        `
        *,
        service_devices (*),
        service_statuses (*),
        service_assignments (technician_id, is_active, profiles:technician_id (full_name)),
        service_diagnosis (*),
        service_estimates (*, service_estimate_items (*)),
        service_parts (*, products (sku, name_en)),
        service_warranties (*, service_warranty_claims (*)),
        service_status_history (*, to_status:to_status_id (code, label_en, label_ta), from_status:from_status_id (code))
      `
      )
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (filter?.customerId) {
      query = query.eq('customer_id', filter.customerId);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Unable to load service tickets: ${error.message}`);

    const mapped: ServiceTicketDetail[] = (data ?? []).map((row) => {
      const dev = Array.isArray(row.service_devices)
        ? row.service_devices[0]
        : row.service_devices;
      const st = Array.isArray(row.service_statuses)
        ? row.service_statuses[0]
        : row.service_statuses;
      const assigns = (Array.isArray(row.service_assignments)
        ? row.service_assignments
        : []) as Array<{
        technician_id?: string;
        is_active?: boolean;
        profiles?: { full_name?: string };
      }>;
      const activeAssign = assigns.find((a) => a.is_active);
      const diag = Array.isArray(row.service_diagnosis)
        ? row.service_diagnosis[0]
        : row.service_diagnosis;
      const est = Array.isArray(row.service_estimates)
        ? row.service_estimates[0]
        : row.service_estimates;
      const wrn = Array.isArray(row.service_warranties)
        ? row.service_warranties[0]
        : row.service_warranties;

      return {
        id: row.id,
        ticketNumber: row.ticket_number,
        trackingToken: row.tracking_token,
        customerId: row.customer_id || undefined,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        customerEmail: row.customer_email || undefined,
        device: {
          id: dev?.id || row.device_id,
          category: dev?.device_category || 'laptop',
          brand: dev?.brand || '',
          model: dev?.model || '',
          serialNumber: dev?.serial_number || undefined,
          accessoriesReceived: dev?.accessories_received || undefined,
          physicalCondition: dev?.physical_condition || undefined,
          deviceImages: dev?.device_images || [],
        },
        priority: row.priority || 'normal',
        reportedIssue: row.reported_issue,
        customerNotes: row.customer_notes || undefined,
        expectedDeliveryDate: row.expected_delivery_date || undefined,
        statusCode: st?.code || 'request_received',
        assignedTechnicianId: activeAssign?.technician_id,
        assignedTechnicianName: activeAssign?.profiles?.full_name,
        diagnosis: diag
          ? {
              id: diag.id,
              technicianId: diag.technician_id,
              technicianName: activeAssign?.profiles?.full_name || 'Technician',
              findings: diag.findings,
              internalNotes: diag.internal_notes || undefined,
              recommendedAction: diag.recommended_action || undefined,
              repairImages: diag.repair_images || [],
              updatedAt: diag.updated_at,
            }
          : undefined,
        estimate: est
          ? {
              id: est.id,
              estimateNumber: est.estimate_number,
              partsTotal: Number(est.parts_total),
              laborTotal: Number(est.labor_total),
              otherCharges: Number(est.other_charges),
              taxAmount: Number(est.tax_amount),
              discountAmount: Number(est.discount_amount),
              finalAmount: Number(est.final_amount),
              approvalStatus: est.approval_status,
              approvedAt: est.approved_at || undefined,
              approvedByCustomerName: est.approved_by_customer_name || undefined,
              notes: est.notes || undefined,
              createdAt: est.created_at,
              items: (est.service_estimate_items || []).map(
                (it: {
                  id: string;
                  item_type: 'part' | 'labor' | 'other';
                  description: string;
                  quantity: number;
                  unit_price: number;
                  tax_rate: number;
                  line_total: number;
                }) => ({
                  id: it.id,
                  itemType: it.item_type,
                  description: it.description,
                  quantity: it.quantity,
                  unitPrice: Number(it.unit_price),
                  taxRate: Number(it.tax_rate),
                  lineTotal: Number(it.line_total),
                })
              ),
            }
          : undefined,
        partsUsed: (row.service_parts || []).map(
          (pt: {
            id: string;
            product_id: string;
            quantity: number;
            unit_price: number;
            created_at: string;
            products?: { sku?: string; name_en?: string };
          }) => ({
            id: pt.id,
            productId: pt.product_id,
            sku: pt.products?.sku || '',
            productName: pt.products?.name_en || 'Spare Part',
            quantity: pt.quantity,
            unitPrice: Number(pt.unit_price),
            lineTotal: Number(pt.unit_price) * pt.quantity,
            addedByName: 'Technician',
            createdAt: pt.created_at,
          })
        ),
        warranty: wrn
          ? {
              id: wrn.id,
              warrantyNumber: wrn.warranty_number,
              warrantyDays: wrn.warranty_days,
              startDate: wrn.start_date,
              expiryDate: wrn.expiry_date,
              terms: wrn.terms,
              claims: (wrn.service_warranty_claims || []).map(
                (cl: {
                  id: string;
                  claim_number: string;
                  reported_issue: string;
                  resolution_notes?: string;
                  status: WarrantyClaim['status'];
                  created_at: string;
                }) => ({
                  id: cl.id,
                  claimNumber: cl.claim_number,
                  reportedIssue: cl.reported_issue,
                  resolutionNotes: cl.resolution_notes || undefined,
                  status: cl.status,
                  createdAt: cl.created_at,
                })
              ),
            }
          : undefined,
        history: (row.service_status_history || []).map(
          (h: {
            id: string;
            from_status?: { code?: string };
            to_status?: { code?: string; label_en?: string; label_ta?: string };
            customer_visible: boolean;
            note?: string;
            created_at: string;
          }) => ({
            id: h.id,
            fromStatusCode: h.from_status?.code,
            toStatusCode: h.to_status?.code || 'request_received',
            toStatusLabel: {
              en: h.to_status?.label_en || 'Updated',
              ta: h.to_status?.label_ta || 'புதுப்பிக்கப்பட்டது',
            },
            changedByName: 'Staff',
            customerVisible: Boolean(h.customer_visible),
            note: h.note || undefined,
            timestamp: h.created_at,
          })
        ),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        deliveredAt: row.delivered_at || undefined,
      };
    });

    if (filter?.technicianId) {
      return mapped.filter((t) => t.assignedTechnicianId === filter.technicianId);
    }
    return mapped;
  },

  async getTicketByNumber(ticketNumber: string): Promise<ServiceTicketDetail | null> {
    const tickets = await this.listTickets();
    return (
      tickets.find((t) => t.ticketNumber.toUpperCase() === ticketNumber.trim().toUpperCase()) ?? null
    );
  },

  async createTicket(
    input: ServiceBookingInput & {
      priority?: TicketPriority;
      customerId?: string;
      idempotencyKey?: string;
    },
    _actor?: UserProfile | null
  ): Promise<{ ticketNumber: string; trackingToken: string; savedOffline: boolean }> {
    const idempotencyKey =
      input.idempotencyKey ||
      (typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `key-${Date.now()}`);

    const client = requireSupabase();
    const { data, error } = await client.rpc('create_public_service_request', {
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
      p_customer_email: input.customerEmail || null,
      p_device_category: input.deviceCategory,
      p_device_brand: input.deviceBrand,
      p_device_model: input.deviceModel,
      p_serial_number: input.serialNumber || null,
      p_accessories_received: input.accessoriesReceived || null,
      p_reported_issue: input.reportedIssue,
      p_physical_condition: input.physicalCondition || null,
      p_customer_notes: input.customerNotes || null,
      p_expected_delivery_date: input.expectedDeliveryDate || null,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      throw new Error(`Unable to create service request: ${error.message}`);
    }
    if (!data?.ticket_number) {
      throw new Error('Service request did not return a ticket number');
    }
    return {
      ticketNumber: data.ticket_number as string,
      trackingToken: data.tracking_token as string,
      savedOffline: false,
    };
  },

  async assignTechnician(
    ticketId: string,
    technicianId: string,
    _actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const { error } = await client.rpc('assign_service_technician', {
      p_service_request_id: ticketId,
      p_technician_id: technicianId,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async updateTicketMetadata(
    ticketId: string,
    patch: { priority?: TicketPriority; expectedDeliveryDate?: string },
    _actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const updates: Record<string, unknown> = {};
    if (patch.priority) updates.priority = patch.priority;
    if (patch.expectedDeliveryDate !== undefined) {
      updates.expected_delivery_date = patch.expectedDeliveryDate || null;
    }
    const { error } = await client
      .from('service_requests')
      .update(updates)
      .eq('id', ticketId);
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async transitionStatus(
    ticketId: string,
    toStatusCode: string,
    note: string,
    customerVisible: boolean,
    _actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const { error } = await client.rpc('transition_service_status', {
      p_service_request_id: ticketId,
      p_to_status_code: toStatusCode,
      p_note: note || null,
      p_customer_visible: customerVisible,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async saveDiagnosis(
    ticketId: string,
    input: ServiceDiagnosisInput,
    actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const images = (input.repairImagesText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const client = requireSupabase();
    const { error } = await client.from('service_diagnosis').insert({
      service_request_id: ticketId,
      technician_id: actor.id,
      findings: input.findings,
      internal_notes: input.internalNotes || null,
      recommended_action: input.recommendedAction || null,
      repair_images: images,
    });
    if (error) throw new Error(error.message);
    return this.transitionStatus(
      ticketId,
      'diagnosis',
      `Diagnosis recorded: ${input.findings.slice(0, 120)}`,
      true,
      actor
    );
  },

  async prepareEstimate(
    ticketId: string,
    input: ServiceEstimateFormInput,
    _actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const { error } = await client.rpc('prepare_service_estimate', {
      p_service_request_id: ticketId,
      p_items: input.items.map((item) => ({
        item_type: item.itemType,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        tax_rate: item.taxRate,
      })),
      p_discount_amount: input.discountAmount,
      p_notes: input.notes || null,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async respondToEstimate(
    ticketId: string,
    decision: 'approved' | 'rejected',
    actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const remoteList = await this.listTickets();
    const target = remoteList.find((t) => t.id === ticketId);
    const estId = target?.estimate?.id;
    if (!estId) throw new Error('Estimate ID missing');
    const { error } = await client.rpc('respond_to_service_estimate', {
      p_estimate_id: estId,
      p_decision: decision,
      p_customer_name: actor.fullName,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async addPartUsage(
    ticketId: string,
    productId: string,
    quantity: number,
    _actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    if (quantity <= 0) throw new Error('Quantity must be greater than zero');
    const client = requireSupabase();
    const { error } = await client.rpc('add_service_part_usage', {
      p_service_request_id: ticketId,
      p_product_id: productId,
      p_quantity: quantity,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async issueWarranty(
    ticketId: string,
    input: ServiceWarrantyInput,
    _actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const { error } = await client.rpc('issue_service_warranty', {
      p_service_request_id: ticketId,
      p_warranty_days: input.warrantyDays,
      p_terms: input.terms,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async addWarrantyClaim(
    ticketId: string,
    input: WarrantyClaimInput,
    actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const claimNumber = `CLM-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const client = requireSupabase();
    const remoteList = await this.listTickets();
    const ticket = remoteList.find((t) => t.id === ticketId);
    if (!ticket?.warranty) throw new Error('No warranty certificate issued for this ticket');

    const { error } = await client.from('service_warranty_claims').insert({
      warranty_id: ticket.warranty.id,
      claim_number: claimNumber,
      reported_issue: input.reportedIssue,
      resolution_notes: input.resolutionNotes || null,
      status: input.resolutionNotes ? 'resolved' : 'open',
      handled_by: actor.id,
    });
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async updateWarrantyClaim(
    ticketId: string,
    claimId: string,
    patch: { status: WarrantyClaim['status']; resolutionNotes?: string },
    actor: UserProfile
  ): Promise<ServiceTicketDetail> {
    const client = requireSupabase();
    const { error } = await client
      .from('service_warranty_claims')
      .update({
        status: patch.status,
        resolution_notes: patch.resolutionNotes || null,
        handled_by: actor.id,
      })
      .eq('id', claimId);
    if (error) throw new Error(error.message);
    const refreshed = (await this.listTickets()).find((t) => t.id === ticketId);
    if (!refreshed) throw new Error('Ticket not found');
    return refreshed;
  },

  async trackTicketPublic(
    ticketNumber: string,
    verification: string
  ): Promise<TrackedServiceTicket | null> {
    const cleanTicket = ticketNumber.trim().toUpperCase();
    const cleanVerif = verification.trim().toUpperCase();
    if (!cleanTicket || !cleanVerif) return null;

    const client = requireSupabase();
    const { data, error } = await client.rpc('track_service_ticket', {
      p_ticket_number: cleanTicket,
      p_verification: cleanVerif,
    });
    if (error) throw new Error(`Unable to look up service ticket: ${error.message}`);
    if (!data) return null;

    const step =
      DEFAULT_STATUSES.find((s) => s.code === data.status?.code) ?? DEFAULT_STATUSES[0];

    return {
      ticketNumber: data.ticket_number,
      trackingToken: cleanVerif,
      device: data.device,
      status: {
        code: step.code,
        label: step.label,
        colorToken: step.colorToken,
        step: step.sortOrder,
      },
      reportedIssue: data.reported_issue,
      expectedDeliveryDate: data.expected_delivery_date,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      estimatedTotal: data.estimated_total != null ? Number(data.estimated_total) : undefined,
      warrantyDays: data.warranty_days != null ? Number(data.warranty_days) : undefined,
      history: (data.history ?? []).map(
        (entry: {
          status_code: string;
          label_en: string;
          label_ta: string;
          note?: string;
          timestamp: string;
        }) => ({
          statusCode: entry.status_code,
          label: { en: entry.label_en, ta: entry.label_ta },
          note: entry.note,
          timestamp: entry.timestamp,
        })
      ),
    };
  },
};
