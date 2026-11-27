# Smart contract implementation gate

Do not deploy a production contract until the receivable assignment, investor claim, custody model, permitted financier class, payment rails and recovery waterfall have been approved by qualified Indian counsel and regulated partners.

Proposed first contract set (after approval):
1. `InvoiceRegistry`: stores opaque invoice reference hash, buyer acceptance attestation, amount ceiling, due date, legal-document hash and state. No GSTIN or document content.
2. `ReceivableEscrow`: holds supported settlement assets only if a compliant custody/payment model exists; supports partial funding and deterministic distribution.
3. `PositionLedger`: tracks fractional claims without promising free transferability; transfer restrictions are enforced.
4. `RecoveryReserve`: separate, ring-fenced reserve accounting with strict eligibility and governance.

Required controls: OpenZeppelin AccessControl, Pausable, ReentrancyGuard, SafeERC20, multisig admin, timelock, role separation, per-invoice caps, exact total allocation invariant, idempotent settlement IDs, emergency pause, invariant tests, fuzzing and independent audit.

Network decision: Polygon PoS is the initial EVM candidate for low-cost settlement. Benchmark Polygon PoS and Base at deployment time using actual transaction estimates and bridge/custody availability. Gas price alone is not a sufficient chain-selection metric. Use a testnet for development and never deploy with real funds from this prototype.