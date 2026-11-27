import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const path = new URL(req.url).pathname.replace(/\/$/, "");
  try {
    if (req.method === "GET" && path.endsWith("/health")) return json({ ok: true, service: "Credexa API", runtime: "Supabase Edge Functions" });

    if (req.method === "POST" && path.endsWith("/demo-login")) {
      const { role } = await req.json();
      if (!["borrower", "financier"].includes(role)) return json({ error: "Choose borrower or financier." }, 400);
      const email = Deno.env.get(role === "borrower" ? "DEMO_BORROWER_EMAIL" : "DEMO_FINANCIER_EMAIL");
      const password = Deno.env.get(role === "borrower" ? "DEMO_BORROWER_PASSWORD" : "DEMO_FINANCIER_PASSWORD");
      if (!email || !password) return json({ error: "Demo login is not configured yet. The project owner must add the demo account secrets to Supabase Edge Function secrets." }, 503);
      const publicClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
      if (error) return json({ error: "Demo account is not seeded or credentials are invalid." }, 503);
      return json({ session: data.session, user: data.user, role });
    }

    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Authentication required." }, 401);
    const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: authError } = await db.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "Invalid or expired session." }, 401);
    const user = userData.user;

    if (req.method === "GET" && path.endsWith("/me")) {
      const { data, error } = await db.from("profiles").select("id, full_name, role, demo_account").eq("id", user.id).single();
      if (error) return json({ error: error.message }, 400);
      return json({ profile: data });
    }

    if (req.method === "GET" && path.endsWith("/dashboard")) {
      const role = new URL(req.url).searchParams.get("role");
      if (!["borrower", "financier"].includes(role ?? "")) return json({ error: "Invalid role." }, 400);
      const [invoices, investments, ledger] = await Promise.all([
        db.from("invoices").select("id, invoice_number, seller_business_id, buyer_name, amount_paise, due_date, risk_rating, risk_score, status, funded_amount_paise, created_at").order("created_at", { ascending: false }),
        db.from("investments").select("id, invoice_id, amount_paise, status, created_at").order("created_at", { ascending: false }),
        db.from("wallet_transactions").select("id, transaction_type, amount_paise, description, created_at").order("created_at", { ascending: false }).limit(30),
      ]);
      const failed = [invoices, investments, ledger].find((x) => x.error);
      if (failed) return json({ error: failed.error!.message }, 400);
      return json({ invoices: invoices.data, investments: investments.data, transactions: ledger.data });
    }

    if (req.method === "POST" && path.endsWith("/invoices")) {
      const body = await req.json();
      const { business_id, invoice_number, buyer_name, buyer_gstin, amount_paise, invoice_date, due_date, document_path } = body ?? {};
      if (!business_id || !invoice_number || !buyer_name || !Number.isSafeInteger(amount_paise) || amount_paise < 100000 || !invoice_date || !due_date) return json({ error: "Provide valid business, invoice, buyer, amount and date fields. Amount is in paise." }, 400);
      const { data, error } = await db.from("invoices").insert({ seller_business_id: business_id, invoice_number, buyer_name, buyer_gstin: buyer_gstin || null, amount_paise, invoice_date, due_date, document_path: document_path || null, status: "submitted" }).select().single();
      if (error) return json({ error: error.message }, 400);
      return json({ invoice: data }, 201);
    }

    if (req.method === "POST" && path.endsWith("/investments")) {
      const { invoice_id, amount_paise } = await req.json();
      if (!invoice_id || !Number.isSafeInteger(amount_paise) || amount_paise < 100000) return json({ error: "Minimum demo investment is ₹1,000." }, 400);
      const { data, error } = await db.rpc("create_demo_investment", { p_invoice_id: invoice_id, p_amount_paise: amount_paise });
      if (error) return json({ error: error.message }, 400);
      return json({ investment: data }, 201);
    }
    return json({ error: "Route not found." }, 404);
  } catch (error) {
    console.error(error);
    return json({ error: "Unexpected server error." }, 500);
  }
});