import { createUserClient } from '../supabase.js';

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required.' });
  const client = createUserClient(token);
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) return res.status(401).json({ error: 'Invalid or expired session.' });
  req.user = user;
  req.db = client;
  next();
}