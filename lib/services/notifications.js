import { createAdminClient } from '@/lib/supabase/server';

/**
 * Create an in-app notification and prepare channel hooks for future WhatsApp/SMS/Email adapters.
 */
export async function createNotification({
  userId = null,
  roleTarget = null,
  title,
  message,
  type = 'general',
  referenceId = null,
  channel = 'in_app',
}) {
  const adminClient = createAdminClient();
  if (!adminClient) return null;

  const { data, error } = await adminClient
    .from('notifications')
    .insert({
      user_id: userId,
      role_target: roleTarget,
      title,
      message,
      type,
      reference_id: referenceId,
      channel,
    })
    .select()
    .single();

  if (error) {
    console.error('Notification insert failed:', error.message);
    return null;
  }

  return data;
}

/**
 * Future integration extension point for WhatsApp / Email / SMS.
 * External services are intentionally not triggered unless credentials are explicitly wired.
 */
export async function dispatchExternalNotificationChannel() {
  return {
    dispatched: false,
    reason: 'External WhatsApp/SMS/Email providers are not configured.',
  };
}
