// Supabase Edge Function: admin-invite-staff
// Securely invites or provisions staff accounts using Supabase Auth Admin API.
// Service-role credentials stay strictly inside Supabase Edge Function runtime secrets.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface InviteStaffPayload {
  email: string;
  fullName: string;
  phone?: string;
  roleSlug: 'admin' | 'manager' | 'technician' | 'sales_staff' | 'inventory_staff' | 'customer';
  password?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Verify caller identity & role via user-scoped client
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: caller },
      error: callerError,
    } = await userClient.auth.getUser();

    if (callerError || !caller) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: callerProfile } = await userClient
      .from('profiles')
      .select('is_active, roles:role_id ( slug )')
      .eq('id', caller.id)
      .single();

    const callerRoleObj = Array.isArray(callerProfile?.roles)
      ? callerProfile?.roles[0]
      : callerProfile?.roles;
    const callerRole = callerRoleObj?.slug;

    if (!callerProfile?.is_active || !['super_admin', 'admin'].includes(callerRole)) {
      return new Response(JSON.stringify({ error: 'Forbidden: Administrator role required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as InviteStaffPayload;
    if (!body.email || !body.fullName || !body.roleSlug) {
      return new Response(JSON.stringify({ error: 'email, fullName, and roleSlug are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. Execute privileged Auth Admin invitation using server-only service key
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    let targetUserId: string;
    if (body.password && body.password.length >= 8) {
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: body.email.trim().toLowerCase(),
        password: body.password,
        email_confirm: true,
        user_metadata: {
          full_name: body.fullName.trim(),
          phone: body.phone?.trim() || null,
        },
      });
      if (createErr || !created.user) {
        return new Response(JSON.stringify({ error: createErr?.message || 'Failed to create user' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      targetUserId = created.user.id;
    } else {
      const { data: invited, error: inviteErr } = await adminClient.auth.admin.inviteUserByEmail(
        body.email.trim().toLowerCase(),
        {
          data: {
            full_name: body.fullName.trim(),
            phone: body.phone?.trim() || null,
          },
        }
      );
      if (inviteErr || !invited.user) {
        return new Response(JSON.stringify({ error: inviteErr?.message || 'Failed to invite user' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      targetUserId = invited.user.id;
    }

    // 3. Assign requested role (handle_new_auth_user trigger sets 'customer' first)
    const { data: roleRow } = await adminClient
      .from('roles')
      .select('id')
      .eq('slug', body.roleSlug)
      .single();

    if (roleRow) {
      await adminClient
        .from('profiles')
        .update({
          role_id: roleRow.id,
          full_name: body.fullName.trim(),
          phone: body.phone?.trim() || null,
        })
        .eq('id', targetUserId);
    }

    await adminClient.from('audit_logs').insert({
      actor_id: caller.id,
      action: 'STAFF_INVITE',
      table_name: 'profiles',
      record_id: targetUserId,
      new_data: { summary: `Provisioned ${body.roleSlug} account for ${body.email}` },
    });

    return new Response(
      JSON.stringify({ userId: targetUserId, email: body.email, role: body.roleSlug }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
