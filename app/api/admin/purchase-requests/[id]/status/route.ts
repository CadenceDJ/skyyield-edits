import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = getSupabase();
    const body = await request.json();
    const { action, notes, ...additionalData } = body;

    const { data: currentRequest } = await supabase
      .from('device_purchase_requests')
      .select('*')
      .eq('id', id)
      .single();

    if (!currentRequest) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    let updateData: Record<string, any> = {};

    switch (action) {
      case 'approve':
        updateData = { status: 'approved', approved_at: new Date().toISOString(), approval_notes: notes };
        break;
      case 'cancel':
        updateData = { status: 'cancelled', approval_notes: notes };
        break;
      case 'ordered':
        updateData = { status: 'ordered', ordered_at: new Date().toISOString(), order_reference: additionalData.order_reference, supplier: additionalData.supplier };
        break;
      case 'shipped':
        updateData = { status: 'shipped', shipped_at: new Date().toISOString(), tracking_number: additionalData.tracking_number };
        break;
      case 'received':
        updateData = { status: 'received', received_at: new Date().toISOString() };
        break;
      case 'assign':
        updateData = { status: 'assigned', assigned_at: new Date().toISOString() };
        break;
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('device_purchase_requests')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // When equipment is received, create install and setup tasks
    if (action === 'received' && data) {
      const partnerId = data.location_partner_id || currentRequest.location_partner_id
      const companyName = data.metadata?.partner_company || currentRequest.metadata?.partner_company || 'Location Partner'
      const deviceCount = data.quantity || currentRequest.quantity || 0
      const deviceType = data.product_name || currentRequest.product_name || 'Access Point'

      if (partnerId) {
        // 1. Create install scheduling task (assigned to admin initially)
        await supabase.from('admin_tasks').insert({
          title: `Schedule Install: ${companyName}`,
          description: `Equipment received (${deviceCount}x ${deviceType}). Schedule installation with the location partner and assign a contractor.`,
          severity: 'high',
          partner_id: partnerId,
          partner_type: 'location_partner',
          due_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          completion_type: 'user_complete',
          status: 'pending',
          source: 'device_received',
          metadata: {
            purchase_request_id: data.id || id,
            device_type: deviceType,
            device_count: deviceCount,
            requires_contractor_assignment: true,
          },
          created_at: new Date().toISOString()
        })

        // 2. Create network setup tasks (blocked until install complete)
        const setupTasks = [
          { title: 'UniFi Network Setup', description: 'Configure UniFi controller, adopt devices, set up SSIDs and network profiles for the venue.' },
          { title: 'SYX Network Setup', description: 'Configure XNET Passpoint profile on devices for SYX data offload network.' },
          { title: 'SYH Network Setup', description: 'Configure Helium Passpoint profile on devices for SYH data offload network.' },
        ]

        for (const task of setupTasks) {
          await supabase.from('admin_tasks').insert({
            title: `${task.title}: ${companyName}`,
            description: task.description,
            severity: 'medium',
            partner_id: partnerId,
            partner_type: 'location_partner',
            due_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            completion_type: 'user_complete',
            status: 'blocked',
            source: 'post_install_setup',
            metadata: {
              purchase_request_id: data.id || id,
              depends_on: 'installation_complete',
              setup_type: task.title.toLowerCase().replace(/\s+/g, '_'),
            },
            created_at: new Date().toISOString()
          })
        }

        // 3. Send install scheduling Calendly to location partner
        try {
          const { data: partner } = await supabase
            .from('location_partners')
            .select('contact_email, email, company_name, contact_name, contact_full_name')
            .eq('id', partnerId)
            .single()

          if (partner) {
            const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://skyyield.io'
            await fetch(`${appUrl}/api/integrations/calendly/send`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                calendly_type: 'location_partner_install',
                entity_id: partnerId,
                entity_type: 'location_partner',
                email: partner.contact_email || partner.email,
                name: partner.contact_name || partner.contact_full_name,
              })
            })
          }
        } catch (calErr) {
          console.error('[Purchase Status] Failed to send install Calendly:', calErr)
        }

        // 4. Log activity
        await supabase.from('activity_log').insert({
          entity_type: 'location_partner',
          entity_id: partnerId,
          action: 'equipment_received_tasks_created',
          action_category: 'equipment',
          description: `Equipment received for ${companyName}. Install and network setup tasks created.`,
          metadata: {
            purchase_request_id: data.id || id,
            tasks_created: ['install_scheduling', 'unifi_setup', 'syx_setup', 'syh_setup']
          }
        })
      }
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
