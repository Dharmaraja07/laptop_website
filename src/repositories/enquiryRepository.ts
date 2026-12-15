import { requireSupabase } from '@/lib/supabase';
import type { ContactFormInput, ProductEnquiryInput } from '@/schemas/public';
import type { UserProfile } from '@/types/auth';
import type {
  ContactMessageRecord,
  ContactMessageStatus,
  EnquiryStatus,
  ProductEnquiryRecord,
} from '@/types/erp';

export const enquiryRepository = {
  async submitEnquiry(input: ProductEnquiryInput): Promise<{ referenceId: string }> {
    const client = requireSupabase();
    const { data, error } = await client.rpc('submit_public_enquiry', {
      p_product_id: input.productId || null,
      p_product_name: input.productName || 'General Hardware',
      p_customer_name: input.customerName,
      p_phone: input.phone,
      p_email: input.email || null,
      p_message: input.message,
    });
    if (error) throw new Error(`Unable to submit enquiry: ${error.message}`);
    return { referenceId: String(data?.reference_id || `ENQ-${Date.now().toString().slice(-5)}`) };
  },

  async listEnquiries(): Promise<ProductEnquiryRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_enquiries')
      .select(
        `
        *,
        assignee:assigned_to ( full_name ),
        enquiry_activity_history ( id, actor_name, activity_type, note, created_at )
      `
      )
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load product enquiries: ${error.message}`);
    return (data ?? []).map((row) => {
      const assignee = Array.isArray(row.assignee) ? row.assignee[0] : row.assignee;
      const acts = Array.isArray(row.enquiry_activity_history)
        ? (row.enquiry_activity_history as Record<string, unknown>[])
        : [];
      return {
        id: row.id,
        referenceId: row.reference_id,
        productId: row.product_id || undefined,
        productName: row.product_name,
        customerId: row.customer_id || undefined,
        customerName: row.customer_name,
        phone: row.phone,
        email: row.email || undefined,
        message: row.message,
        status: row.status as EnquiryStatus,
        assignedToId: row.assigned_to || undefined,
        assignedToName: assignee?.full_name || undefined,
        quotationAmount: row.quotation_amount != null ? Number(row.quotation_amount) : undefined,
        quotationNotes: row.quotation_notes || undefined,
        internalNotes: row.internal_notes || undefined,
        convertedSaleId: row.converted_sale_id || undefined,
        convertedOrderId: row.converted_order_id || undefined,
        activities: acts.map((a) => ({
          id: String(a.id),
          actorName: String(a.actor_name),
          activityType: String(a.activity_type),
          note: String(a.note),
          createdAt: String(a.created_at),
        })),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  },

  async updateEnquiry(
    enquiryId: string,
    patch: {
      status?: EnquiryStatus;
      assignedToId?: string;
      assignedToName?: string;
      quotationAmount?: number;
      quotationNotes?: string;
      internalNotes?: string;
      convertedSaleId?: string;
      convertedOrderId?: string;
      activityNote?: string;
    },
    actor: UserProfile
  ): Promise<ProductEnquiryRecord> {
    const client = requireSupabase();
    const updates: Record<string, unknown> = {};
    if (patch.status) updates.status = patch.status;
    if (patch.assignedToId !== undefined) updates.assigned_to = patch.assignedToId || null;
    if (patch.quotationAmount !== undefined) updates.quotation_amount = patch.quotationAmount;
    if (patch.quotationNotes !== undefined) updates.quotation_notes = patch.quotationNotes;
    if (patch.internalNotes !== undefined) updates.internal_notes = patch.internalNotes;
    if (patch.convertedSaleId !== undefined) updates.converted_sale_id = patch.convertedSaleId;
    if (patch.convertedOrderId !== undefined) updates.converted_order_id = patch.convertedOrderId;

    const { error } = await client
      .from('product_enquiries')
      .update(updates)
      .eq('id', enquiryId);
    if (error) throw new Error(error.message);

    if (patch.assignedToId) {
      await client
        .from('enquiry_assignments')
        .update({ is_active: false })
        .eq('enquiry_id', enquiryId)
        .eq('is_active', true);
      await client.from('enquiry_assignments').insert({
        enquiry_id: enquiryId,
        assigned_to: patch.assignedToId,
        assigned_by: actor.id,
        is_active: true,
      });
    }

    await client.from('enquiry_activity_history').insert({
      enquiry_id: enquiryId,
      actor_id: actor.id,
      actor_name: actor.fullName,
      activity_type: patch.status || 'updated',
      note:
        patch.activityNote ||
        `Updated enquiry${patch.status ? ` status to ${patch.status}` : ''}`,
    });

    const all = await this.listEnquiries();
    const updated = all.find((e) => e.id === enquiryId);
    if (!updated) throw new Error('Enquiry not found');
    return updated;
  },

  async submitContactMessage(input: ContactFormInput): Promise<{ referenceId: string }> {
    const client = requireSupabase();
    const { data, error } = await client.rpc('submit_contact_message', {
      p_name: input.name,
      p_phone: input.phone,
      p_email: input.email || null,
      p_subject: input.subject,
      p_message: input.message,
    });
    if (error) throw new Error(`Unable to send message: ${error.message}`);
    return { referenceId: String(data?.reference_id || `MSG-${Date.now().toString().slice(-5)}`) };
  },

  async listContactMessages(): Promise<ContactMessageRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('contact_messages')
      .select('*, assignee:assigned_to ( full_name )')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load contact messages: ${error.message}`);
    return (data ?? []).map((row) => {
      const assignee = Array.isArray(row.assignee) ? row.assignee[0] : row.assignee;
      return {
        id: row.id,
        referenceId: row.reference_id,
        name: row.name,
        phone: row.phone,
        email: row.email || undefined,
        subject: row.subject,
        message: row.message,
        status: row.status as ContactMessageStatus,
        assignedToId: row.assigned_to || undefined,
        assignedToName: assignee?.full_name || undefined,
        replyNote: row.reply_note || undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  },

  async updateContactMessage(
    id: string,
    patch: {
      status?: ContactMessageStatus;
      assignedToId?: string;
      assignedToName?: string;
      replyNote?: string;
    }
  ): Promise<ContactMessageRecord> {
    const client = requireSupabase();
    const updates: Record<string, unknown> = {};
    if (patch.status) updates.status = patch.status;
    if (patch.assignedToId !== undefined) updates.assigned_to = patch.assignedToId || null;
    if (patch.replyNote !== undefined) updates.reply_note = patch.replyNote;
    const { error } = await client.from('contact_messages').update(updates).eq('id', id);
    if (error) throw new Error(error.message);
    const list = await this.listContactMessages();
    const updated = list.find((m) => m.id === id);
    if (!updated) throw new Error('Message not found');
    return updated;
  },
};
