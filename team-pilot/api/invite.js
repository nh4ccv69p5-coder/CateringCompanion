import { createClient } from '@supabase/supabase-js';

export function inviteHandler(env = process.env, client = createClient) {
  return async function invite(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const reply = (status, error) => res.status(status).json({ error });
    if (req.method !== 'POST') return reply(405, 'Nur POST erlaubt.');
    const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, TEAM_SITE_URL } = env;
    if (![SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, TEAM_SITE_URL].every(Boolean)) {
      return reply(503, 'Einladungen sind für diese Umgebung nicht eingerichtet.');
    }
    const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization || '')?.[1];
    if (!token) return reply(401, 'Bitte melde dich erneut an.');
    const { company, email, name } = req.body ?? {};
    if (typeof company !== 'string' || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(company)
      || typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || typeof name !== 'string' || !name.trim() || name.trim().length > 80) return reply(400, 'Bitte prüfe Name und E-Mail-Adresse.');
    const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
    const user = client(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth, global: { headers: { Authorization: 'Bearer ' + token } }
    });
    try {
      const account = await user.auth.getUser(token);
      if (account.error || !account.data.user) return reply(401, 'Bitte melde dich erneut an.');
      const address = email.trim().toLowerCase();
      const { error } = await user.rpc('cc_prepare_invite', { company, email_address: address, person_name: name.trim() });
      if (error?.code === '42501') return reply(403, 'Nur die Leitung kann einladen.');
      if (error) return reply(502, 'Die Einladung konnte nicht vorbereitet werden.');
      const admin = client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth });
      const { error: sendError } = await admin.auth.admin.inviteUserByEmail(address, { redirectTo: TEAM_SITE_URL });
      if (['email_exists', 'user_already_exists'].includes(sendError?.code)) {
        return res.status(200).json({ existing: true });
      }
      if (sendError) return reply(502, 'Keine E-Mail versendet. Bitte versuche es erneut.');
      return res.status(200).json({ existing: false });
    } catch {
      return reply(502, 'Der Einladungsdienst ist gerade nicht erreichbar.');
    }
  };
}
export default inviteHandler();
