import { test, describe, before } from "node:test";
import assert from "node:assert";
import { validateIBAN } from "../src/domain/iban.js";
import { FlowGuardState, initializeRuntime, join, sendEvent } from "../src/runtime.js";
import { extractorAgent } from "../src/participants/extractor-agent.js";
import { complianceAgent } from "../src/participants/compliance-agent.js";
import { treasuryAgent } from "../src/participants/treasury-agent.js";
import { user } from "../src/participants/user.js";
import { SemanticEvent } from "@mozaik-ai/core";

describe("FlowGuard Multi-Agent Engine Tests", () => {
  let state: FlowGuardState;

  before(() => {
    state = new FlowGuardState();
    initializeRuntime({ state });
    join(user);
    join(extractorAgent);
    join(complianceAgent);
    join(treasuryAgent);
  });

  test("ISO 13616 IBAN Validator validates real German IBAN", () => {
    const res = validateIBAN("DE89370400440532013000");
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.country, "DE");
  });

  test("ISO 13616 IBAN Validator rejects checksum corrupted IBAN", () => {
    const res = validateIBAN("DE89370400440532013009");
    assert.strictEqual(res.valid, false);
  });

  test("Multi-Agent Cascade: Clean micro-invoice executes to sandbox", async () => {
    const event = SemanticEvent.create("invoice.submitted", user.getId(), {
      invoiceId: "TEST-001",
      vendorName: "Valid Supplier",
      rawText: "INVOICE #TEST-001 | Vendor: Valid Supplier | IBAN: DE89370400440532013000 | BIC: TESTDE01 | Total: EUR 500.00",
    });
    sendEvent(event, user.getId());

    await new Promise((r) => setTimeout(r, 200));

    const draft = state.drafts.find((d) => d.invoiceId === "TEST-001");
    assert.ok(draft);
    assert.strictEqual(draft.amount, 500);

    const compliance = state.complianceChecks.get(draft.draftId);
    assert.ok(compliance);
    assert.strictEqual(compliance.ibanValid, true);
    assert.strictEqual(compliance.sanctionMatch, false);

    const decision = state.decisions.get(draft.draftId);
    assert.ok(decision);
    assert.strictEqual(decision.tier, "AUTO_APPROVED");
    assert.strictEqual(decision.settlementStatus, "EXECUTED_SANDBOX");
    assert.ok(decision.transactionHash);
  });

  test("Multi-Agent Cascade: Sanction hit is rejected by Treasury", async () => {
    const event = SemanticEvent.create("invoice.submitted", user.getId(), {
      invoiceId: "TEST-002",
      vendorName: "BLOCKED_SUPPLIER GmbH",
      rawText: "INVOICE #TEST-002 | Vendor: BLOCKED_SUPPLIER GmbH | IBAN: DE89370400440532013000 | BIC: TESTDE01 | Total: €8,000.00",
    });
    sendEvent(event, user.getId());

    await new Promise((r) => setTimeout(r, 200));

    const draft = state.drafts.find((d) => d.invoiceId === "TEST-002");
    assert.ok(draft);
    const decision = state.decisions.get(draft.draftId);
    assert.ok(decision);
    assert.strictEqual(decision.tier, "REJECTED");
    assert.strictEqual(decision.settlementStatus, "REJECTED");
  });

  test("Multi-Agent Cascade: Mid-tier amount requires Manager approval", async () => {
    const event = SemanticEvent.create("invoice.submitted", user.getId(), {
      invoiceId: "TEST-003",
      vendorName: "Standard Corp SAS",
      rawText: "INVOICE #TEST-003 | Vendor: Standard Corp SAS | IBAN: DE89370400440532013000 | BIC: TESTDE01 | Total: €4,500.00",
    });
    sendEvent(event, user.getId());

    await new Promise((r) => setTimeout(r, 200));

    const draft = state.drafts.find((d) => d.invoiceId === "TEST-003");
    assert.ok(draft);
    const decision = state.decisions.get(draft.draftId);
    assert.ok(decision);
    assert.strictEqual(decision.tier, "MANAGER_APPROVAL_REQUIRED");
    assert.strictEqual(decision.settlementStatus, "HELD_FOR_REVIEW");
  });
});
