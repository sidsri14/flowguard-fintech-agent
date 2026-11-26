import "dotenv/config";
import { OpenAIChatCompletions, SemanticEvent } from "@mozaik-ai/core";
import { FlowGuardState, initializeRuntime, join, sendEvent } from "./runtime.js";
import { FinanceInferenceRunner } from "./runner.js";
import { extractorAgent } from "./participants/extractor-agent.js";
import { complianceAgent } from "./participants/compliance-agent.js";
import { treasuryAgent } from "./participants/treasury-agent.js";
import { user } from "./participants/user.js";

async function runFlowGuardDemo() {
  console.log("================================================================================");
  console.log("  FLOWGUARD: AUTONOMOUS MULTI-AGENT SEPA & FINTECH ORCHESTRATION ENGINE");
  console.log("  Built with @mozaik-ai/core for JigJoy Black Friday AI Hackathon 2026");
  console.log("================================================================================\n");

  const state = new FlowGuardState(50000);

  initializeRuntime({
    state,
    inferenceRunnerConfig: {
      supportedModels: [
        {
          endpoint: new OpenAIChatCompletions(),
          specification: {
            name: "gpt-5.4",
            provider: "openai",
            supportsReasoningEffort: false,
            supportedReasoningEfforts: [],
            supportsStreaming: false,
            contextWindowSize: 128000,
            supportedContextItemTypes: [],
            maxOutputTokens: 4096,
            supportsFunctionCalling: true,
            supportsStructuredOutput: true,
          },
        },
      ],
      runner: new FinanceInferenceRunner(),
    },
  });

  // Join participants into the concurrent Mozaik runtime
  join(user);
  join(extractorAgent);
  join(complianceAgent);
  join(treasuryAgent);

  console.log("[Runtime]: All 4 participants successfully joined runtime mesh.\n");

  // Helper to submit an invoice from the human user
  function submitInvoice(invoiceId: string, vendorName: string, rawText: string) {
    const payload = { invoiceId, vendorName, rawText };
    const event = SemanticEvent.create("invoice.submitted", user.getId(), payload);
    sendEvent(event, user.getId());
  }

  // Transaction 1: Clean micro-payment (€450.00)
  console.log("--- [SCENARIO 1: Clean Micro-Invoice (Straight-Through-Processing)] ---");
  submitInvoice(
    "INV-2026-001",
    "Bavaria Cloud GmbH",
    "INVOICE #INV-2026-001 | Vendor: Bavaria Cloud GmbH | IBAN: DE89370400440532013000 | BIC: BYLADEM1001 | Total Due: EUR 450.00 | Net 30 Terms"
  );

  // Allow multi-agent event cascade to propagate
  await new Promise((r) => setTimeout(r, 200));

  // Transaction 2: Mid-tier enterprise invoice (€6,800.00)
  console.log("\n--- [SCENARIO 2: Enterprise Tier (Requires Dual-Control Manager Approval)] ---");
  submitInvoice(
    "INV-2026-002",
    "Nordic Data Systems AB",
    "INVOICE #INV-2026-002 | Vendor: Nordic Data Systems AB | IBAN: DE89370400440532013000 | BIC: NEDSSE22 | Total Amount: €6,800.00 | Annual Server License"
  );

  await new Promise((r) => setTimeout(r, 200));

  // Transaction 3: High-risk sanction match
  console.log("\n--- [SCENARIO 3: Sanction Hit (Auto-Refusal & Threat Containment)] ---");
  submitInvoice(
    "INV-2026-003",
    "SANCTIONED_VENDOR Holdings",
    "INVOICE #INV-2026-003 | Vendor: SANCTIONED_VENDOR Holdings | IBAN: DE89370400440532013000 | BIC: UNKNOWN | Total Due: €12,500.00 | Consulting Services"
  );

  await new Promise((r) => setTimeout(r, 200));

  // Transaction 4: Invalid IBAN Checksum
  console.log("\n--- [SCENARIO 4: Corrupted IBAN Checksum Failure] ---");
  submitInvoice(
    "INV-2026-004",
    "Parisian Media SAS",
    "INVOICE #INV-2026-004 | Vendor: Parisian Media SAS | IBAN: FR1420041010050500013M02607 | BIC: BNPAPRPP | Total: €850.00 | Ad Campaign"
  );

  await new Promise((r) => setTimeout(r, 200));

  console.log("\n================================================================================");
  console.log("  SUMMARY AUDIT REPORT");
  console.log("================================================================================");
  console.log(`Total Drafts Extracted:    ${state.drafts.length}`);
  console.log(`Total Compliance Audits:   ${state.complianceChecks.size}`);
  console.log(`Total Treasury Decisions:  ${state.decisions.size}`);
  console.log(`Total Audit Events Logged: ${state.auditLog.length}`);
  console.log("================================================================================\n");
}

runFlowGuardDemo().catch(console.error);
