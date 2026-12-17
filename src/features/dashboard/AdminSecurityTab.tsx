import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, History, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/AuthContext';
import {
  ALL_PERMISSIONS,
  getEffectiveRolePermissions,
  ROLE_LABELS,
} from '@/features/auth/rbac';
import { useToast } from '@/hooks/useToast';
import { AdminAiHealthCard } from '@/features/dashboard/AdminAiHealthCard';
import { AdminStaffManagementSection } from '@/features/dashboard/AdminStaffManagementSection';
import { adminRepository } from '@/repositories/adminRepository';
import type { PermissionCode, RoleSlug } from '@/types/auth';
import { downloadCsvFile } from '@/utils/csvExport';
import { formatDateTime } from '@/utils/format';

const CONFIGURABLE_ROLES: RoleSlug[] = [
  'manager',
  'technician',
  'sales_staff',
  'inventory_staff',
  'customer',
];

export function AdminSecurityTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [auditSearch, setAuditSearch] = useState('');
  const [, setRefreshTick] = useState(0);

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => adminRepository.listAuditLogs(),
  });

  const permMut = useMutation({
    mutationFn: ({ role, permissions }: { role: RoleSlug; permissions: PermissionCode[] }) =>
      adminRepository.updateRolePermissions(role, permissions, user!),
    onSuccess: (_data, vars) => {
      setRefreshTick((t) => t + 1);
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({ title: `Permissions updated for ${ROLE_LABELS[vars.role]}`, variant: 'success' });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Error', variant: 'error' }),
  });

  const togglePermission = (role: RoleSlug, perm: PermissionCode) => {
    const current = getEffectiveRolePermissions(role);
    const next = current.includes(perm)
      ? current.filter((p) => p !== perm)
      : [...current, perm];
    permMut.mutate({ role, permissions: next });
  };

  const filteredLogs = auditLogs.filter((log) => {
    if (!auditSearch.trim()) return true;
    const q = auditSearch.trim().toLowerCase();
    return `${log.actorName} ${log.action} ${log.tableName} ${log.summary}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-6">
      <AdminAiHealthCard />
      <AdminStaffManagementSection auditLogs={auditLogs} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-secondary" />
            Configurable RBAC Role Permissions
          </CardTitle>
          <CardDescription>
            Super Admin and Admin always retain full platform governance. Customize module
            permissions for operational roles below.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="bg-muted/40 uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Permission Code</th>
                  {CONFIGURABLE_ROLES.map((r) => (
                    <th key={r} className="px-3 py-3 text-center">
                      {ROLE_LABELS[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ALL_PERMISSIONS.map((perm) => (
                  <tr key={perm} className="hover:bg-muted/20">
                    <td className="px-4 py-2.5 font-mono font-semibold">{perm}</td>
                    {CONFIGURABLE_ROLES.map((role) => {
                      const granted = getEffectiveRolePermissions(role).includes(perm);
                      return (
                        <td key={role} className="px-3 py-2.5 text-center">
                          <div className="flex justify-center">
                            <Checkbox
                              aria-label={`${role} ${perm}`}
                              checked={granted}
                              onCheckedChange={() => togglePermission(role, perm)}
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-secondary" />
            Security &amp; Operations Audit Logs ({filteredLogs.length})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search actor, table, or action..."
              className="max-w-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                downloadCsvFile(
                  `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
                  ['Timestamp', 'Actor', 'Role', 'Action', 'Table', 'Summary'],
                  filteredLogs.map((l) => [
                    l.createdAt,
                    l.actorName,
                    l.actorRole,
                    l.action,
                    l.tableName,
                    l.summary,
                  ])
                )
              }
            >
              <Download className="h-4 w-4" />
              Export Audit CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-muted/40 uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Table / Module</th>
                  <th className="px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      {log.actorName}{' '}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        ({log.actorRole})
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant="outline">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-secondary">{log.tableName}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
