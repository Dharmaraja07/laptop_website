import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Paperclip, Trash2, UploadCloud } from 'lucide-react';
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
import { useToast } from '@/hooks/useToast';
import { storageRepository } from '@/repositories/storageRepository';
import type { ServiceAttachmentRecord, ServiceAttachmentType } from '@/types/erp';
import { formatDateTime } from '@/utils/format';

const ATTACHMENT_LABELS: Record<ServiceAttachmentType, string> = {
  device_photo: 'Device Photo',
  condition_photo: 'Condition Photo',
  diagnosis_photo: 'Diagnosis Photo',
  repair_progress: 'Repair Progress',
  completion_photo: 'Completion Photo',
  document: 'Supporting Document (PDF)',
};

export function ServiceAttachmentsSection({ serviceRequestId }: { serviceRequestId: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [attType, setAttType] = useState<ServiceAttachmentType>('diagnosis_photo');
  const [progress, setProgress] = useState<number | null>(null);

  const { data: attachments = [] } = useQuery({
    queryKey: ['service-attachments', serviceRequestId],
    queryFn: () => storageRepository.listServiceAttachments(serviceRequestId),
    enabled: Boolean(serviceRequestId),
  });

  const uploadMut = useMutation({
    mutationFn: async (files: FileList) => {
      for (let i = 0; i < files.length; i += 1) {
        await storageRepository.uploadServiceAttachment(
          serviceRequestId,
          files[i],
          attType,
          user,
          (pct) => setProgress(pct)
        );
      }
    },
    onSuccess: () => {
      setProgress(null);
      void qc.invalidateQueries({ queryKey: ['service-attachments', serviceRequestId] });
      toast({ title: 'Attachment uploaded to secure storage', variant: 'success' });
    },
    onError: (e) => {
      setProgress(null);
      toast({ title: e instanceof Error ? e.message : 'Upload failed', variant: 'error' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (att: ServiceAttachmentRecord) => storageRepository.deleteServiceAttachment(att),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['service-attachments', serviceRequestId] });
      toast({ title: 'Attachment removed', variant: 'default' });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Paperclip className="h-4 w-4 text-secondary" />
          Service Photos &amp; Supporting Documents ({attachments.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Attachment Stage / Type</Label>
            <Select
              value={attType}
              onValueChange={(v) => setAttType(v as ServiceAttachmentType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ATTACHMENT_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="srv-att-upload">Upload Photo / PDF (Max 10 MB)</Label>
            <Input
              id="srv-att-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              multiple
              disabled={uploadMut.isPending}
              onChange={(e) => {
                if (e.target.files?.length) {
                  uploadMut.mutate(e.target.files);
                }
              }}
            />
          </div>
        </div>

        {progress !== null && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-secondary transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">Uploading... {progress}%</p>
          </div>
        )}

        {attachments.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            <UploadCloud className="mb-1.5 h-5 w-5" />
            No photos or documents uploaded for this ticket yet.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {attachments.map((att) => (
              <div key={att.id} className="overflow-hidden rounded-xl border border-border bg-card">
                {att.mimeType.startsWith('image/') && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.fileName}
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-32 items-center justify-center bg-muted/40">
                    <FileText className="h-8 w-8 text-secondary" />
                  </div>
                )}
                <div className="space-y-1.5 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">{ATTACHMENT_LABELS[att.attachmentType]}</Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-destructive"
                      onClick={() => deleteMut.mutate(att)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="truncate font-medium">{att.fileName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {(att.fileSize / 1024).toFixed(0)} KB &bull; {formatDateTime(att.createdAt)}
                  </p>
                  {att.previewUrl && (
                    <a
                      href={att.previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-secondary hover:underline"
                    >
                      View / Download
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
