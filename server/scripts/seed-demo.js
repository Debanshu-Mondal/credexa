import 'dotenv/config';
import { supabaseAdmin } from '../src/supabase.js';

const accounts = [
  { email: process.env.DEMO_BORROWER_EMAIL, password: process.env.DEMO_BORROWER_PASSWORD, role: 'borrower', name: 'Aarav Sharma', business: 'Aster Components' },
  { email: process.env.DEMO_FINANCIER_EMAIL, password: process.env.DEMO_FINANCIER_PASSWORD, role: 'financier', name: 'Mira Mehta', business: null }
];
for (const account of accounts) {
  if (!account.email || !account.password || account.password.length < 12) throw new Error('Set both demo emails and passwords (minimum 12 characters) in server/.env.');
  let { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  let user = users.find(u => u.email?.toLowerCase() === account.email.toLowerCase());
  if (!user) {
    const created = await supabaseAdmin.auth.admin.createUser({ email: account.email, password: account.password, email_confirm: true, user_metadata: { demo_account: true } });
    if (created.error) throw created.error;
    user = created.data.user;
  } else {
    const updated = await supabaseAdmin.auth.admin.updateUserById(user.id, { password: account.password, email_confirm: true });
    if (updated.error) throw updated.error;
  }
  const { error: profileError } = await supabaseAdmin.from('profiles').upsert({ id: user.id, full_name: account.name, role: account.role, demo_account: true });
  if (profileError) throw profileError;
  if (account.business) {
    const { data: existing } = await supabaseAdmin.from('businesses').select('id').eq('owner_id', user.id).limit(1).maybeSingle();
    if (!existing) {
      const { error } = await supabaseAdmin.from('businesses').insert({ owner_id: user.id, legal_name: account.business, display_name: account.business, gstin: 'DEMOONLY0000000', verification_status: 'demo_unverified' });
      if (error) throw error;
    }
  }
  console.log(`Seeded ${account.role}: ${account.email}`);
}
const { data: borrower } = await supabaseAdmin.from('profiles').select('id').eq('role','borrower').eq('demo_account',true).single();
const { data: financier } = await supabaseAdmin.from('profiles').select('id').eq('role','financier').eq('demo_account',true).single();
const { count: credits } = await supabaseAdmin.from('wallet_transactions').select('*', { count: 'exact', head: true }).eq('user_id', financier.id).eq('transaction_type','demo_credit');
if (!credits) { const { error } = await supabaseAdmin.from('wallet_transactions').insert({ user_id: financier.id, transaction_type: 'demo_credit', amount_paise: 12500000, description: 'Initial demo wallet credit (₹1,25,000)', demo_record: true }); if (error) throw error; }
const { data: business } = await supabaseAdmin.from('businesses').select('id').eq('owner_id', borrower.id).single();
const { count } = await supabaseAdmin.from('invoices').select('*', { count: 'exact', head: true }).eq('seller_business_id', business.id);
if (!count) {
  const sample = [
    ['DEMO-INV-001','Tata Motors Ltd.',85000000,'2026-11-01','2026-12-18','AAA',96,'funded',85000000],
    ['DEMO-INV-002','Reliance Retail',42000000,'2026-11-05','2027-01-04','AA',89,'listed',30240000],
    ['DEMO-INV-003','ITC Limited',61000000,'2026-11-08','2027-01-12','A',81,'listed',29280000],
    ['DEMO-INV-004','Regional Distributor',27500000,'2026-11-10','2027-01-22','BBB+',68,'listed',9625000]
  ].map(([invoice_number,buyer_name,amount_paise,invoice_date,due_date,risk_rating,risk_score,status,funded_amount_paise])=>({seller_business_id:business.id,invoice_number,buyer_name,amount_paise,invoice_date,due_date,risk_rating,risk_score,status,funded_amount_paise}));
  const { error } = await supabaseAdmin.from('invoices').insert(sample);
  if (error) throw error;
}
console.log('Demo seed complete. All seeded records are explicitly marked demo-only.');