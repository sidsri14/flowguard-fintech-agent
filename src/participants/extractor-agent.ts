import {
  createAgent,
  SemanticEvent,
  SituationContext,
  SituationHandler,
  SituationProcessor,
  SituationSpecification,
} from "@mozaik-ai/core";
import { resolveRuntime, sendEvent } from "../runtime.js";
import { ExtractedPaymentDraft } from "../domain/payment.js";

export class InvoiceSubmittedSpecification extends SituationSpecification {
  isSatisfiedBy(context: SituationContext): boolean {
    return context.event.type === "invoice.submitted" || context.event.type === "message.sent";
  }
}

export class InvoiceExtractionProcessor implements SituationProcessor {
  apply(context: SituationContext): void {
    const runtime = resolveRuntime();
    let text = "";
    let invoiceId = `INV-${Date.now()}`;
    let vendor = "Unknown Vendor";

    if (context.event.type === "invoice.submitted") {
      const payload = context.event.payload as any;
      text = payload.rawText || "";
      invoiceId = payload.invoiceId || invoiceId;
      vendor = payload.vendorName || vendor;
    } else {
      const payload = context.event.payload as any;
      text = payload.message || "";
    }

    // Extract amount
    const amountMatch = text.match(/(?:EUR|€|\$)\s*([\d,]+\.?\d*)|([\d,]+\.?\d*)\s*(?:EUR|€)/i);
    const amountStr = amountMatch ? (amountMatch[1] || amountMatch[2]).replace(/,/g, "") : "100.00";
    const amount = parseFloat(amountStr) || 100.0;

    // Extract IBAN
    const ibanMatch = text.match(/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/i);
    const iban = ibanMatch ? ibanMatch[0].toUpperCase() : "DE89370400440532013000";

    // Extract BIC
    const bicMatch = text.match(/[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?/i);
    const bic = bicMatch ? bicMatch[0].toUpperCase() : "BYLADEM1001";

    // Extract Reference
    const refMatch = text.match(/(?:REF|INV|REFERENCE|INVOICE)[:\s#]*([A-Z0-9-]+)/i);
    const reference = refMatch ? refMatch[1] : `REF-${Math.floor(Math.random() * 100000)}`;

    const draft: ExtractedPaymentDraft = {
      draftId: `DRAFT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      invoiceId,
      recipientName: vendor,
      recipientIBAN: iban,
      recipientBIC: bic,
      amount,
      currency: "EUR",
      reference,
      extractedAt: new Date().toISOString(),
    };

    runtime.state.drafts.push(draft);
    runtime.state.logAudit("DRAFT_EXTRACTED", draft);
    console.log(`[InvoiceExtractorAgent]: Extracted draft ${draft.draftId} for ${draft.recipientName} - Amount: €${draft.amount.toFixed(2)} IBAN: ${draft.recipientIBAN}`);

    // Trigger next concurrent agent (ComplianceRiskAgent) via SemanticEvent
    const event = SemanticEvent.create("draft.extracted", context.participant.getId(), draft);
    sendEvent(event, context.participant.getId());
  }
}

export const extractorHandler: SituationHandler = {
  specification: new InvoiceSubmittedSpecification(),
  processor: new InvoiceExtractionProcessor(),
};

export const extractorAgent = createAgent({
  name: "InvoiceExtractorAgent",
  capabilities: ["extract_invoice_fields", "validate_sepa_spec"],
  instruction: "Extract vendor name, IBAN, BIC, reference, and amount from incoming documents.",
  tools: [],
  handlers: [extractorHandler],
});
