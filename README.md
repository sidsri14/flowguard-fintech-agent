# FlowGuard: Autonomous Multi-Agent SEPA & Fintech Orchestration Engine

Built with **`@mozaik-ai/core`** for the **JigJoy Black Friday AI Hackathon 2026** (Finance & Fintech Track).

---

## Overview

Corporate payment ingestion and accounts payable (AP) workflows face strict regulatory requirements:
1. **Invoice Parsing**: Ingesting messy, unstructured invoice data (IBAN, BIC, reference, amount).
2. **Compliance & Sanctions Screening**: Verifying IBAN mathematical checksums (ISO 13616) and checking international sanctions lists (OFAC / EU lists) to prevent financial crime.
3. **Dual-Control Treasury Governance**: Enforcing corporate authority limits (Straight-Through-Processing for micro-expenses <= €1,000; dual-signature Manager review for €1,000–€10,000; CFO escalation for > €10,000).

**FlowGuard** orchestrates these responsibilities across **3 concurrent, communicating Mozaik agents** and a human operator within a shared state mesh.

---

## Multi-Agent Architecture

```
[ Human User / AP Specialist ]
            │ (invoice.submitted)
            ▼
[ InvoiceExtractorAgent ] ───(draft.extracted)───► [ ComplianceRiskAgent ]
                                                          │ (compliance.completed)
                                                          ▼
[ TreasuryOperator Alert ] ◄──(treasury.decision)─── [ TreasuryApprovalAgent ]
```

1. **`InvoiceExtractorAgent`**:
   - Ingests raw invoices and payment memos.
   - Parses vendor identity, IBAN, BIC, currency, and amount.
   - Emits `draft.extracted` event with structured `ExtractedPaymentDraft`.

2. **`ComplianceRiskAgent`**:
   - Executes real **ISO 13616 IBAN Checksum Validation** (piece-wise MOD-97 algorithm).
   - Screens recipient entities against international sanction databases.
   - Evaluates AML transaction velocity.
   - Emits `compliance.completed` event with a composite risk score (0–100).

3. **`TreasuryApprovalAgent`**:
   - Enforces organizational financial policies and dual-control limits:
     - **Auto-Approved (STP)**: Amount <= €1,000 and clean risk score -> executes sandbox settlement hash.
     - **Manager Approval Required**: Amount between €1,000 and €10,000 -> holds for review.
     - **CFO Escalation**: Amount > €10,000 -> escalates to executive review queue.
     - **Rejection**: Any sanction hit or invalid IBAN checksum -> automatic refusal.
   - Emits `treasury.decision` to notify participants.

---

## Verification & Automated Tests

Run the test suite:
```bash
npm test
# or: npx tsx --test test/flowguard.test.ts
```

Output:
```
✔ ISO 13616 IBAN Validator validates real German IBAN
✔ ISO 13616 IBAN Validator rejects checksum corrupted IBAN
✔ Multi-Agent Cascade: Clean micro-invoice executes to sandbox (STP)
✔ Multi-Agent Cascade: Sanction hit is rejected by Treasury
✔ Multi-Agent Cascade: Mid-tier amount requires Manager approval
5 tests passed (100% success rate)
```

## Running the Demo

```bash
npm start
# or: npx tsx src/main.ts
```
