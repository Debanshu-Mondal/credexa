# Credexa — invoice-backed finance prototype

Credexa is a role-based web prototype for MSME invoice financing. It contains separate borrower and financier workspaces, a demo risk rating, fractional investment flow, wallet ledger, 85/15 auto-invest configuration, and a recovery playbook.

## Run locally
No build step or package install is required.
```bash
cd credexa
python3 -m http.server 4173
```
Open http://localhost:4173.

## What's implemented
- Borrower overview, invoice register, invoice submission form and demo risk-assessment response.
- Financier overview, invoice marketplace, fractional investment modal, portfolio, wallet and auto-invest configuration.
- 85% AAA/AA/A + 15% BBB+ waterfall; BBB is excluded from auto-allocation.
- Allocation total validation, per-session wallet ledger, and recovery playbook UI.
- Responsive layout for desktop and mobile.

## Important prototype boundaries
This is a front-end prototype. State is held in browser memory and resets on refresh. File inputs are not uploaded. GSTIN validation checks only the 15-character format; it does not query GSTN. No real wallet, token, stablecoin, custody, bank transfer, investor KYC, sanctions screening, credit bureau, buyer confirmation, smart contract, or legal recovery action is connected. Do not use real personal, GST, invoice or financial data.

## Suggested production architecture
- Next.js + TypeScript application with separate borrower, financier and operations RBAC.
- Supabase Postgres with row-level security; Supabase Auth; private object storage for invoices.
- Backend verification adapters for an authorised GST Suvidha Provider / GSTN integration, buyer confirmation, duplicate invoice detection, bureau and bank-statement providers (subject to consent and legal basis).
- Risk engine as a versioned service; store input features, score, rating, model version, reason codes and human override audit trail.
- Polygon PoS EVM contracts for escrow/receivable-position accounting only after legal structuring; never put GSTIN, invoice PDFs or personal data on-chain.
- INR collection and payout through a regulated banking/payment partner. Do not represent a crypto wallet balance as INR custody.

## Regulatory / legal design gate (India)
Before production, obtain Indian fintech/factoring/securities counsel advice on whether the operator is a TReDS platform, factoring platform, lender/LSP, investment platform, pooled investment vehicle or another regulated activity. RBI's 2026 TReDS Directions describe authorised operators, eligible financiers, factoring units, invoice genuineness, accepted buyer obligations and assignment requirements. A GSTIN alone is not proof that an invoice is genuine, accepted, unpaid, unencumbered or assignable. Do not launch public fractional investor participation or pooled auto-invest without a written legal opinion and required authorisations.

The product must explicitly choose recourse or non-recourse financing per transaction. In non-recourse factoring, buyer default is not automatically a borrower debt that can be clawed back from the MSME. In recourse structures, recovery rights must be supported by signed enforceable agreements, guarantees/security where valid, notice, dispute handling and applicable law. A smart contract cannot seize assets outside its control or override insolvency law.

## Proposed risk policy (initial, illustrative)
Score is 0–100 (higher is safer):

| Feature | Weight |
|---|---:|
| Buyer credit quality / payment history | 30% |
| Buyer acceptance and invoice authenticity | 25% |
| Invoice tenor / ageing | 15% |
| MSME payment / operating history | 10% |
| Concentration / exposure | 10% |
| Dispute, fraud and duplicate-finance flags | 10% |

Rating bands: AAA 95–100; AA 88–94; A 80–87; BBB+ 65–79; BBB below 65. Hard-stop conditions (buyer rejection, duplicate invoice, disputed invoice, invalid GST status, sanctions/fraud flag, already assigned/financed receivable) override the numeric score and block listing. A production score requires backtesting, calibration, explainability, fairness review and human approval; do not infer default probability directly from these illustrative points.

## Waterfall rules
- 85% target to AAA, AA and A.
- 15% target to BBB+ only.
- 0% to BBB in automatic mode.
- Rebalance only when new eligible receivables are available and after concentration, maturity, liquidity, buyer and sector caps.
- If a sleeve cannot be filled, keep unallocated funds idle; never silently spill into BBB.
- Disclose fees, expected loss, liquidity limits, maturity and the fact that yield is not guaranteed.

## Recovery sequence
1. Monitor due date and payment status; reconcile buyer disputes.
2. Send contractual reminders and formal notices.
3. Route buyer settlement to a legally controlled collection account where valid.
4. Apply reserves only where contractual and legally permitted.
5. Escalate to authorised collections/legal counsel under a documented policy.
6. Record recoveries, costs, investor allocation and complaints/audit history.

Avoid a generic “clawback” switch. Enforceable recourse must be transaction-specific and disclosed before financing.

## Supabase database + live demo setup
The repository includes a Supabase Edge Function API at `supabase/functions/credexa-api/index.ts`, deployed as `credexa-api`. The frontend calls it directly; no always-on Express server or Render service is required for the current demo endpoints. The function supports health checks, demo login, authenticated profile/dashboard reads, invoice creation and demo investment requests. Deploy updates with the Supabase CLI or dashboard after editing the function source. The **Try live database demo** button signs into a seeded borrower or financier account and fetches database-backed records. Existing prototype controls are still session-only simulations unless individually wired to the API. The older `server/` Express implementation is retained as an optional local reference, not the deployed runtime.

Do not commit `server/.env`. Keep the Supabase service-role key on the server only.
