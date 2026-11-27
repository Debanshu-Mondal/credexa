import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { supabaseAdmin } from './supabase.js';
import { requireAuth } from './middleware/auth.js';

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_ORIGIN?.split(',') || true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('tiny'));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'Credexa API' }));

app.post('/api/demo/login', async (req, res) => {
  const role = req.body?.role;
  if (!['borrower', 'financier'].includes(role)) return res.status(400).json({ error: 'Choose borrower or financier.' });
  const email = role === 'borrower' ? process.env.DEMO_BORROWER_EMAIL : process.env.DEMO_FINANCIER_EMAIL;
  const password = role === 'borrower' ? process.env.DEMO_BORROWER_PASSWORD : process.env.DEMO_FINANCIER_PASSWORD;
  if (!email || !password) return res.status(503).json({ error: 'Demo accounts have not been configured by the project owner.' });
  const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });
  if (error) return res.status(503).json({ error: 'Demo account is not seeded yet. Run npm run seed:demo after configuring the server.' });
  res.json({ session: data.session, user: data.user, role });
});

app.get('/api/me', requireAuth, async (req, res) => {
  const { data, error } = await req.db.from('profiles').select('id, full_name, role, demo_account').eq('id', req.user.id).single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ profile: data });
});

app.get('/api/dashboard', requireAuth, async (req, res) => {
  const role = req.query.role;
  if (!['borrower', 'financier'].includes(role)) return res.status(400).json({ error: 'Invalid role.' });
  const [invoices, investments, ledger] = await Promise.all([
    req.db.from('invoices').select('id, invoice_number, seller_business_id, buyer_name, amount_paise, due_date, risk_rating, risk_score, status, funded_amount_paise, created_at').order('created_at', { ascending: false }),
    req.db.from('investments').select('id, invoice_id, amount_paise, status, created_at').order('created_at', { ascending: false }),
    req.db.from('wallet_transactions').select('id, transaction_type, amount_paise, description, created_at').order('created_at', { ascending: false }).limit(30)
  ]);
  const failed = [invoices, investments, ledger].find(x => x.error);
  if (failed) return res.status(400).json({ error: failed.error.message });
  res.json({ invoices: invoices.data, investments: investments.data, transactions: ledger.data });
});

app.post('/api/invoices', requireAuth, async (req, res) => {
  const { business_id, invoice_number, buyer_name, buyer_gstin, amount_paise, invoice_date, due_date, document_path } = req.body || {};
  if (!business_id || !invoice_number || !buyer_name || !Number.isSafeInteger(amount_paise) || amount_paise < 100000 || !invoice_date || !due_date) {
    return res.status(400).json({ error: 'Provide valid business, invoice, buyer, amount and date fields. Amount is in paise.' });
  }
  const { data, error } = await req.db.from('invoices').insert({
    seller_business_id: business_id, invoice_number, buyer_name, buyer_gstin: buyer_gstin || null,
    amount_paise, invoice_date, due_date, document_path: document_path || null, status: 'submitted'
  }).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ invoice: data });
});

app.post('/api/investments', requireAuth, async (req, res) => {
  const { invoice_id, amount_paise } = req.body || {};
  if (!invoice_id || !Number.isSafeInteger(amount_paise) || amount_paise < 100000) return res.status(400).json({ error: 'Minimum demo investment is ₹1,000.' });
  const { data, error } = await req.db.rpc('create_demo_investment', { p_invoice_id: invoice_id, p_amount_paise: amount_paise });
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ investment: data });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
});
const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`Credexa API listening on ${port}`));