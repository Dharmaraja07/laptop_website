import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { ROLE_LABELS } from '@/features/auth/rbac';
import { useToast } from '@/hooks/useToast';
import type { AuditLogEntry } from '@/repositories/adminRepository';
import { staffRepository } from '@/repositories/staffRepository';
import type { RoleSlug } from '@/types/auth';
import { formatDateTime } from '@/utils/format';

const ALL_ROLES: RoleSlug[] = [
  'super_admin',
  'admin',
  'manager',
  'technician',
  'sales_staff',
  'inventory_staff',
  'customer',
];

const INVITABLE_ROLES: Exclude<RoleSlug, 'super_admin'>[] = [
  'admin',
  'manager',
  'technician',
  'sales_staff',
  'inventory_staff',
  'customer',
];

export function AdminStaffManagementSection({ auditLogs }: { auditLogs: AuditLogEntry[] }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [inviteOpen, setInviteOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleSlug, setRoleSlug] = useState<Exclude<RoleSlug, 'super_admin'>>('technician');
  const [password, setPassword] = useState('');

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin-staff-users'],
    queryFn: () => staffRepository.listUsers(),
  });

  const inviteMut = useMutation({
    mutationFn: () =>
      staffRepository.inviteOrCreateStaff(
        {
          fullName,
          email,
          phone,
          roleSlug,
          password: password.trim() || undefined,
        },
        user!
      ),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['admin-staff-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({ title: `Staff account ready for ${created.fullName}`, variant: 'success' });
      setInviteOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Invite failed', variant: 'error' }),
  });

  const updateUserMut = useMutation({
    mutationFn: ({
      userId,
      nextRole,
      isActive,
    }: {
      userId: string;
      nextRole: RoleSlug;
      isActive: boolean;
    }) => staffRepository.updateUserRoleAndStatus(userId, nextRole, isActive, user!),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['admin-staff-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast({
        title: `Updated ${updated.fullName} (${updated.roleName}, ${updated.isActive ? 'Active' : 'Inactive'})`,
        variant: 'success',
      });
    },
    onError: (e) => toast({ title: e instanceof Error ? e.message : 'Update failed', variant: 'error' }),
  });

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'inactive' && u.isActive) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!`${u.fullName} ${u.email} ${u.phone || ''}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, search]);

  const canManageUsers = user?.role === 'super_admin' || user?.role === 'admin';

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-secondary" />
              Staff &amp; User Accounts ({filteredUsers.length})
            </CardTitle>
            <CardDescription>
              Invite staff via secure Auth Admin function, assign roles, and control account status.
            </CardDescription>
          </div>
          {canManageUsers && (
            <Button type="button" size="sm" variant="secondary" onClick={() => setInviteOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Invite / Create Staff
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="max-w-xs"
            />
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {ALL_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as 'all' | 'active' | 'inactive')}
            >
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="bg-muted/40 uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Sign-In</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                      Loading user directory...
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const activityCount = auditLogs.filter(
                      (log) => log.actorName.toLowerCase() === u.fullName.toLowerCase()
                    ).length;

                    return (
                      <tr key={u.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-foreground">{u.fullName}</p>
                          <p className="text-muted-foreground">
                            {u.email}
                            {u.phone ? ` • ${u.phone}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {canManageUsers ? (
                            <Select
                              value={u.role}
                              disabled={
                                updateUserMut.isPending ||
                                (u.role === 'super_admin' && user?.role !== 'super_admin')
                              }
                              onValueChange={(nextRole) =>
                                updateUserMut.mutate({
                                  userId: u.id,
                                  nextRole: nextRole as RoleSlug,
                                  isActive: u.isActive,
                                })
                              }
                            >
                              <SelectTrigger className="h-8 w-40 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ALL_ROLES.filter(
                                  (r) => r !== 'super_admin' || user?.role === 'super_admin'
                                ).map((r) => (
                                  <SelectItem key={r} value={r}>
                                    {ROLE_LABELS[r]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge variant="outline">{u.roleName}</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={u.isActive ? 'success' : 'destructive'}>
                            {u.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {u.lastSignInAt ? formatDateTime(u.lastSignInAt) : 'Not recorded'}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {activityCount} audit event(s)
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canManageUsers && (
                            <Button
                              type="button"
                              size="sm"
                              variant={u.isActive ? 'outline' : 'secondary'}
                              disabled={updateUserMut.isPending}
                              onClick={() =>
                                updateUserMut.mutate({
                                  userId: u.id,
                                  nextRole: u.role,
                                  isActive: !u.isActive,
                                })
                              }
                            >
                              {u.isActive ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Activate
                                </>
                              )}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite or Create Staff Account</DialogTitle>
            <DialogDescription>
              Leave initial password blank to send an invitation email via Supabase Auth Admin, or
              set a password for immediate staff sign-in.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inviteMut.mutate();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="stf-name">Full Name</Label>
              <Input
                id="stf-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="e.g., Kavitha Rajendran"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="stf-email">Work Email</Label>
                <Input
                  id="stf-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="staff@company.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stf-phone">Phone</Label>
                <Input
                  id="stf-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98400 12345"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Assigned Role</Label>
                <Select
                  value={roleSlug}
                  onValueChange={(v) => setRoleSlug(v as Exclude<RoleSlug, 'super_admin'>)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INVITABLE_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stf-pass">Initial Password (Optional)</Label>
                <Input
                  id="stf-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars or leave empty"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="secondary" disabled={inviteMut.isPending}>
                {inviteMut.isPending ? 'Provisioning...' : 'Provision Account'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
