import {
  createAgent,
  SemanticEvent,
  SituationContext,
  SituationHandler,
  SituationProcessor,
  SituationSpecification,
} from "@mozaik-ai/core";
import { resolveRuntime, sendEvent } from "../runtime.js";
import {
  ExtractedPaymentDraft,
  ComplianceCheckResult,
  TreasuryDecision,
  ApprovalTier,
} from "../domain/payment.js";

export class ComplianceCompletedSpecification extends SituationSpecification {
  isSatisfiedBy(context: SituationContext): boolean {
    return context.event.type === "compliance.completed";
  }
}

export class TreasuryApprovalProcessor implements SituationProcessor {
  apply(context: SituationContext): void {
    const runtime = resolveRuntime();
    const { draft, compliance } = context.event.payload as {
      draft: ExtractedPaymentDraft;
      compliance: ComplianceCheckResult;
    };

    let tier: ApprovalTier = "REJECTED";
    let approved = false;
    let settlementStatus: TreasuryDecision["settlementStatus"] = "REJECTED";
    let transactionHash: string | undefined = undefined;
    let decisionNotes = "";

    if (!compliance.ibanValid) {
      decisionNotes = `Payment refused: Invalid IBAN (${compliance.notes.join("; ")})`;
    } else if (compliance.sanctionMatch) {
      decisionNotes = "Payment refused: High-risk sanction match hit on recipient entity.";
    } else if (draft.amount <= 1000 && compliance.riskScore <= 15) {
      tier = "AUTO_APPROVED";
      approved = true;
      settlementStatus = "EXECUTED_SANDBOX";
      transactionHash = `0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`;
      decisionNotes = "Straight-Through-Processing (STP): Auto-approved within micro-threshold (<= €1,000) and zero compliance flags.";
    } else if (draft.amount <= 10000) {
      tier = "MANAGER_APPROVAL_REQUIRED";
      approved = false;
      settlementStatus = "HELD_FOR_REVIEW";
      decisionNotes = `Dual-Control: Amount €${draft.amount.toFixed(2)} exceeds €1,000 single-operator limit. Routed to Treasury Manager queue.`;
    } else {
      tier = "CFO_APPROVAL_REQUIRED";
      approved = false;
      settlementStatus = "HELD_FOR_REVIEW";
      decisionNotes = `High-Value Escalation: Amount €${draft.amount.toFixed(2)} exceeds €10,000 threshold. Routed to Chief Financial Officer queue.`;
    }

    const decision: TreasuryDecision = {
      draftId: draft.draftId,
      tier,
      approved,
      settlementStatus,
      transactionHash,
      decisionNotes,
      decidedAt: new Date().toISOString(),
    };

    runtime.state.decisions.set(draft.draftId, decision);
    runtime.state.logAudit("TREASURY_DECISION_FINALIZED", decision);

    console.log(`[TreasuryApprovalAgent]: Finalized ${draft.draftId} -> Tier: ${tier} | Status: ${settlementStatus} ${transactionHash ? `| Tx: ${transactionHash}` : ""}`);

    const event = SemanticEvent.create("treasury.decision", context.participant.getId(), decision);
    sendEvent(event, context.participant.getId());
  }
}

export const treasuryHandler: SituationHandler = {
  specification: new ComplianceCompletedSpecification(),
  processor: new TreasuryApprovalProcessor(),
};

export const treasuryAgent = createAgent({
  name: "TreasuryApprovalAgent",
  capabilities: ["dual_control_policy", "liquidity_check", "sandbox_payment_execution"],
  instruction: "Apply corporate treasury spending limits, dual-control workflows, and sandbox settlement.",
  tools: [],
  handlers: [treasuryHandler],
});
