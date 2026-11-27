# Credexa Product Specification (Spec v0.1)

## 1. Objective
Provide a digital workflow for eligible MSMEs to seek early liquidity against genuine, accepted trade receivables and for eligible financiers to finance those receivables under a legally approved structure.

## 2. Actors
- Borrower/MSME seller: registers, completes KYC, submits invoice, consents to verification, accepts financing terms, receives funds and fulfils applicable obligations.
- Buyer/debtor: confirms invoice and unconditional payment obligation where required by the product structure; pays the designated collection account.
- Financier: completes onboarding, funds whole or fractional receivable positions, monitors exposure and receives distributions.
- Platform operations: reviews exceptions, manages fraud, complaints, disputes, collections and audit controls.
- Regulated partners: GST data provider, bank/payment provider, custodian (if required), KYC/AML provider, legal recovery provider.

## 3. Functional requirements
### FR-BORROWER
- FR-B1: User can register and complete business KYC.
- FR-B2: User can provide GSTIN and authorise permitted verification.
- FR-B3: User can upload invoice metadata and private invoice evidence.
- FR-B4: System checks GST status, invoice authenticity, buyer confirmation, duplicate financing and encumbrances through approved integrations.
- FR-B5: System calculates and stores a versioned risk score, rating and reason codes.
- FR-B6: User can review financing terms, recourse type, fees, maturity and assignment/collection terms before signing.
- FR-B7: User can track disbursement, buyer settlement, repayment and disputes.

### FR-FINANCIER
- FR-F1: User can complete KYC/AML and suitability/eligibility checks.
- FR-F2: User can view eligible invoice opportunities and full risk disclosures.
- FR-F3: User can invest fractionally subject to minimums and concentration limits.
- FR-F4: User can see positions, accrued (not guaranteed) returns, maturity and realised distributions.
- FR-F5: User can add/withdraw funds only through a legally approved payment/custody partner.
- FR-F6: User can select manual investing or the 85/15 waterfall.
- FR-F7: User can pause, resume or withdraw from auto-invest subject to existing commitments.

### FR-RISK
- FR-R1: Rating labels: AAA, AA, A, BBB+, BBB (best to riskiest).
- FR-R2: Rating must include numeric score, model version, timestamp and human-readable reason codes.
- FR-R3: Hard-stop fraud/validity/dispute conditions override numeric score and block financing.
- FR-R4: BBB is not eligible for auto-invest; manual BBB investment requires explicit suitability and risk acknowledgement if legally permitted.
- FR-R5: Rates are pricing indications, not guaranteed returns.

### FR-WATERFALL
- FR-W1: Allocate 85% of configured capital to AAA/AA/A.
- FR-W2: Allocate 15% to BBB+.
- FR-W3: Allocate 0% to BBB in auto mode.
- FR-W4: If an eligible sleeve is unfilled, funds remain idle; no silent spillover.
- FR-W5: Enforce issuer, buyer, sector, maturity, geography and invoice concentration limits.
- FR-W6: Persist every proposed and executed allocation with an idempotency key and audit event.

### FR-RECOVERY
- FR-C1: Monitor due dates and payment events.
- FR-C2: Notify buyer, seller and financiers according to contract and privacy rules.
- FR-C3: Create a case on overdue or disputed status.
- FR-C4: Execute only pre-authorised collection, reserve or security steps.
- FR-C5: Escalate to human operations and counsel before legal enforcement.
- FR-C6: Preserve notices, delivery evidence, decisions, costs, proceeds and investor waterfall allocations.

## 4. Risk rating policy (initial hypothesis)
Score 0–100, higher is safer. Buyer credit/payment behaviour 30%; buyer acceptance and invoice authenticity 25%; tenor/ageing 15%; MSME history 10%; concentration 10%; dispute/fraud/duplicate flags 10%. Bands: AAA 95–100, AA 88–94, A 80–87, BBB+ 65–79, BBB below 65. These thresholds and weights are placeholders requiring empirical validation and legal/compliance approval.

## 5. Core data entities
- users(id, role, auth_subject, status, created_at)
- businesses(id, owner_user_id, legal_name, gstin_encrypted, pan_token, kyc_status)
- buyers(id, legal_name, gstin_encrypted, credit_profile_ref, status)
- invoices(id, business_id, buyer_id, invoice_number_hash, amount, currency, issue_date, due_date, evidence_uri, gst_verification_status, buyer_acceptance_status, assignment_status, financing_status)
- risk_assessments(id, invoice_id, score, rating, model_version, reason_codes, hard_stop_codes, assessed_at, reviewer_id)
- offers(id, invoice_id, advance_amount, annualised_rate, fees, recourse_type, maturity, terms_version, status)
- investments(id, financier_id, offer_id, amount, position_units, status)
- wallets(id, owner_user_id, provider_ref, currency, ledger_balance, status)
- ledger_entries(id, wallet_id, transaction_type, amount, reference_type, reference_id, idempotency_key, created_at)
- allocations(id, strategy_id, invoice_id, amount, sleeve, status, created_at)
- strategies(id, financier_id, safe_target_pct, yield_target_pct, min_rating, exclude_bbb, reinvest_enabled, status)
- settlements(id, invoice_id, payer_ref, amount, received_at, bank_reference, reconciliation_status)
- recovery_cases(id, invoice_id, status, recourse_basis, stage, assigned_to, next_action_at)
- audit_events(id, actor_id, entity_type, entity_id, action, before_hash, after_hash, created_at)

## 6. API contract (draft)
- POST /api/businesses — create business profile
- POST /api/businesses/:id/gst-verification — consented GST verification request
- POST /api/invoices — create invoice submission
- POST /api/invoices/:id/verify — run verification workflow
- GET /api/invoices/:id/risk — retrieve latest assessment and reason codes
- GET /api/marketplace/invoices — list eligible receivables
- POST /api/offers/:id/investments — create fractional investment intent
- GET /api/financiers/:id/portfolio — positions and performance
- POST /api/wallet/deposit-intents — payment partner deposit intent
- POST /api/wallet/withdrawal-intents — payment partner withdrawal intent
- PUT /api/strategies/:id — update auto-invest rules
- POST /api/strategies/:id/run — run idempotent allocation cycle
- GET /api/recovery/cases — list permitted recovery cases
- POST /api/recovery/cases/:id/actions — record authorised action (role-gated)

## 7. Smart contract boundaries
Use EVM contracts only for minimal, auditable state: offer/position references, escrow accounting, approved collection distribution and role-gated pause controls. Keep personal data, GSTIN, invoice PDFs and buyer identities off-chain. Require audited contracts, multisig administration, timelocks for privileged changes, emergency pause, replay protection, reentrancy protection, event logging and independent security review. Avoid tokenising an investment claim until securities/factoring counsel approves the legal instrument and transfer restrictions.

## 8. Non-functional requirements
- Security: least privilege, RLS, encryption at rest/in transit, secret manager, MFA for operators, signed webhooks, rate limiting, immutable audit trail.
- Privacy: purpose limitation, consent records, retention/deletion policy, no personal/GST data on-chain.
- Reliability: idempotent payments, reconciliation, retry queues, dead-letter handling, monitoring and incident response.
- Explainability: reason codes, model version, manual override rationale, adverse-action workflow.
- Accessibility: responsive design, keyboard navigation, readable contrast.

## 9. Acceptance criteria
- Borrower can submit a demo invoice and see a clearly labelled simulated risk assessment.
- Financier can invest a fractional amount not exceeding available demo wallet balance.
- BBB is excluded from auto-invest and the strategy rejects totals other than 100%.
- Portfolio and wallet reflect demo actions within the session.
- Recovery UI explains contractual limits and never claims guaranteed clawback.
- All demo screens clearly state that no real GST verification, funds transfer, custody or legal recovery occurs.

## 10. Open legal/product decisions (must resolve before production)
1. Which regulated entity is the operator and what authorisations are required?
2. Is each product factoring, TReDS, loan/LSP, security, pooled vehicle or another instrument?
3. Who may legally act as financier and may retail/Web3 investors participate?
4. Recourse or non-recourse per product; buyer default allocation and seller fraud carve-outs?
5. Who owns/controls INR collection accounts and who is custodian of any digital assets?
6. Which GSTN/GSP, buyer confirmation, KYC, AML, sanctions and payment partners are contracted?
7. How are assignment registration, CERSAI, stamp duty, tax, insolvency and investor disclosures handled?