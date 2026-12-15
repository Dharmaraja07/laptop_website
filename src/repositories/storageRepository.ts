import { requireSupabase } from '@/lib/supabase';
import type { UserProfile } from '@/types/auth';
import type { ProductImage } from '@/types/domain';
import type { ServiceAttachmentRecord, ServiceAttachmentType } from '@/types/erp';

const PRODUCT_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const SERVICE_ATTACHMENT_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_SERVICE_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function sanitizeFilename(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${base}`;
}

export interface ProductImageEntry extends ProductImage {
  productId: string;
  storagePath?: string;
  sortOrder: number;
}

export const storageRepository = {
  validateFile(file: File, kind: 'product-image' | 'service-attachment'): void {
    const allowed = kind === 'product-image' ? PRODUCT_IMAGE_MIMES : SERVICE_ATTACHMENT_MIMES;
    const maxBytes =
      kind === 'product-image' ? MAX_PRODUCT_IMAGE_BYTES : MAX_SERVICE_ATTACHMENT_BYTES;

    if (!allowed.includes(file.type)) {
      throw new Error(
        `Unsupported file type (${file.type || 'unknown'}). Allowed: ${allowed.join(', ')}`
      );
    }
    if (file.size > maxBytes) {
      throw new Error(
        `File too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Max allowed is ${Math.round(maxBytes / (1024 * 1024))} MB.`
      );
    }
  },

  async listProductImages(productId: string): Promise<ProductImageEntry[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('product_images')
      .select('*')
      .eq('product_id', productId)
      .order('sort_order', { ascending: true });
    if (error) throw new Error(`Unable to load product images: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      productId: row.product_id,
      url: row.url,
      altText: row.alt_text || '',
      isPrimary: Boolean(row.is_primary),
      storagePath: row.storage_path || undefined,
      sortOrder: Number(row.sort_order ?? 0),
    }));
  },

  async uploadProductImage(
    productId: string,
    file: File,
    altText: string,
    onProgress?: (pct: number) => void
  ): Promise<ProductImageEntry> {
    this.validateFile(file, 'product-image');
    onProgress?.(15);

    const client = requireSupabase();
    const existing = await this.listProductImages(productId);
    const isPrimary = existing.length === 0;
    const sortOrder = existing.length;

    const storagePath = `products/${productId}/${sanitizeFilename(file.name)}`;
    const { error: uploadErr } = await client.storage
      .from('product-images')
      .upload(storagePath, file, { contentType: file.type, upsert: false });
    if (uploadErr) throw new Error(`Image upload failed: ${uploadErr.message}`);
    onProgress?.(70);

    const {
      data: { publicUrl },
    } = client.storage.from('product-images').getPublicUrl(storagePath);

    const { data: row, error: dbErr } = await client
      .from('product_images')
      .insert({
        product_id: productId,
        url: publicUrl,
        storage_path: storagePath,
        alt_text: altText || file.name,
        sort_order: sortOrder,
        is_primary: isPrimary,
      })
      .select('*')
      .single();
    if (dbErr || !row) {
      await client.storage.from('product-images').remove([storagePath]);
      throw new Error(`Failed to save image metadata: ${dbErr?.message}`);
    }
    onProgress?.(100);
    return {
      id: row.id,
      productId: row.product_id,
      url: row.url,
      altText: row.alt_text || '',
      isPrimary: Boolean(row.is_primary),
      storagePath: row.storage_path || undefined,
      sortOrder: Number(row.sort_order ?? 0),
    };
  },

  async setPrimaryProductImage(productId: string, imageId: string): Promise<void> {
    const client = requireSupabase();
    await client
      .from('product_images')
      .update({ is_primary: false })
      .eq('product_id', productId);
    const { error } = await client
      .from('product_images')
      .update({ is_primary: true })
      .eq('id', imageId);
    if (error) throw new Error(error.message);
  },

  async deleteProductImage(image: ProductImageEntry): Promise<void> {
    const client = requireSupabase();
    if (image.storagePath) {
      await client.storage.from('product-images').remove([image.storagePath]);
    }
    const { error } = await client.from('product_images').delete().eq('id', image.id);
    if (error) throw new Error(error.message);
  },

  async listServiceAttachments(serviceRequestId: string): Promise<ServiceAttachmentRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('service_attachments')
      .select('*')
      .eq('service_request_id', serviceRequestId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Unable to load service attachments: ${error.message}`);

    const results: ServiceAttachmentRecord[] = [];
    for (const row of data ?? []) {
      const { data: signed } = await client.storage
        .from('service-attachments')
        .createSignedUrl(row.storage_path, 3600);
      results.push({
        id: row.id,
        serviceRequestId: row.service_request_id,
        attachmentType: row.attachment_type as ServiceAttachmentType,
        storagePath: row.storage_path,
        fileName: row.file_name,
        mimeType: row.mime_type,
        fileSize: row.file_size,
        previewUrl: signed?.signedUrl,
        createdAt: row.created_at,
      });
    }
    return results;
  },

  async uploadServiceAttachment(
    serviceRequestId: string,
    file: File,
    attachmentType: ServiceAttachmentType,
    actor?: UserProfile | null,
    onProgress?: (pct: number) => void
  ): Promise<ServiceAttachmentRecord> {
    this.validateFile(file, 'service-attachment');
    onProgress?.(20);

    const client = requireSupabase();
    const storagePath = `tickets/${serviceRequestId}/${sanitizeFilename(file.name)}`;
    const { error: uploadErr } = await client.storage
      .from('service-attachments')
      .upload(storagePath, file, { contentType: file.type, upsert: false });
    if (uploadErr) throw new Error(`Attachment upload failed: ${uploadErr.message}`);
    onProgress?.(70);

    const { data: row, error: dbErr } = await client
      .from('service_attachments')
      .insert({
        service_request_id: serviceRequestId,
        attachment_type: attachmentType,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: file.type,
        file_size: file.size,
        uploaded_by: actor?.id || null,
      })
      .select('*')
      .single();

    if (dbErr || !row) {
      await client.storage.from('service-attachments').remove([storagePath]);
      throw new Error(`Failed to save attachment metadata: ${dbErr?.message}`);
    }

    const { data: signed } = await client.storage
      .from('service-attachments')
      .createSignedUrl(storagePath, 3600);

    onProgress?.(100);
    return {
      id: row.id,
      serviceRequestId: row.service_request_id,
      attachmentType: row.attachment_type as ServiceAttachmentType,
      storagePath: row.storage_path,
      fileName: row.file_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      previewUrl: signed?.signedUrl,
      createdAt: row.created_at,
    };
  },

  async deleteServiceAttachment(attachment: ServiceAttachmentRecord): Promise<void> {
    const client = requireSupabase();
    await client.storage.from('service-attachments').remove([attachment.storagePath]);
    const { error } = await client
      .from('service_attachments')
      .delete()
      .eq('id', attachment.id);
    if (error) throw new Error(error.message);
  },
};
