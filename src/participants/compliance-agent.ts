import {
  createAgent,
  SemanticEvent,
  SituationContext,
  SituationHandler,
  SituationProcessor,
  SituationSpecification,
} from "@mozaik-ai/core";
import { resolveRuntime, sendEvent } from "../runtime.js";
import { ExtractedPaymentDraft, ComplianceCheckResult } from "../domain/payment.js";
import { validateIBAN } from "../domain/iban.js";

const SANCTIONED_ENTITIES = ["TERROR_CORP", "BLOCKED_SUPPLIER", "ILLICIT_TRADING", "SANCTIONED_VENDOR"];

export class DraftExtractedSpecification extends SituationSpecification {
  isSatisfiedBy(context: SituationContext): boolean {
    return context.event.type === "draft.extracted";
  }
}

export class ComplianceRiskProcessor implements SituationProcessor {
  apply(context: SituationContext): void {
    const runtime = resolveRuntime();
    const draft = context.event.payload as ExtractedPaymentDraft;

    const ibanCheck = validateIBAN(draft.recipientIBAN);
    const notes: string[] = [];

    // 1. IBAN validity
    if (!ibanCheck.valid) {
      notes.push(`IBAN Checksum failure: ${ibanCheck.reason || "Invalid checksum"}`);
    }

    // 2. Sanctions check
    const sanctionMatch = SANCTIONED_ENTITIES.some((s) =>
      draft.recipientName.toUpperCase().includes(s)
    );
    if (sanctionMatch) {
      notes.push("Sanction match identified on recipient entity name.");
    }

    // 3. Velocity and threshold flag
    const velocityRiskFlag = draft.amount > 50000;
    if (velocityRiskFlag) {
      notes.push("High transaction velocity alert: Amount exceeds €50,000 single transaction threshold.");
    }

    // Calculate composite risk score (0 = clean, 100 = critical threat)
    let riskScore = 0;
    if (!ibanCheck.valid) riskScore += 50;
    if (sanctionMatch) riskScore += 50;
    if (velocityRiskFlag) riskScore += 25;
    riskScore = Math.min(100, Math.max(0, riskScore));

    const result: ComplianceCheckResult = {
      draftId: draft.draftId,
      ibanValid: ibanCheck.valid,
      country: ibanCheck.country || "UNKNOWN",
      sanctionMatch,
      velocityRiskFlag,
      riskScore,
      notes,
      checkedAt: new Date().toISOString(),
    };

    runtime.state.complianceChecks.set(draft.draftId, result);
    runtime.state.logAudit("COMPLIANCE_EVALUATED", result);

    console.log(`[ComplianceRiskAgent]: Evaluated ${draft.draftId} - Valid IBAN: ${result.ibanValid} | Risk Score: ${result.riskScore}/100 | Sanction Hit: ${result.sanctionMatch}`);

    // Trigger next concurrent agent (TreasuryApprovalAgent) via SemanticEvent
    const event = SemanticEvent.create("compliance.completed", context.participant.getId(), { draft, compliance: result });
    sendEvent(event, context.participant.getId());
  }
}

export const complianceHandler: SituationHandler = {
  specification: new DraftExtractedSpecification(),
  processor: new ComplianceRiskProcessor(),
};

export const complianceAgent = createAgent({
  name: "ComplianceRiskAgent",
  capabilities: ["iso_13616_validation", "sanction_screening", "aml_velocity_check"],
  instruction: "Audit payment drafts for IBAN integrity, international sanctions, and AML indicators.",
  tools: [],
  handlers: [complianceHandler],
});
