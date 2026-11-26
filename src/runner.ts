import {
  InferenceInput,
  InferenceOutput,
  InferenceRunner,
  ModelMessageItem,
  SemanticEvent,
  UserMessageItem,
} from "@mozaik-ai/core";

export class FinanceInferenceRunner implements InferenceRunner {
  async run(input: InferenceInput): Promise<InferenceOutput> {
    const lastUserMessage = [...input.context.getItems()]
      .reverse()
      .find((item) => item instanceof UserMessageItem);

    const prompt = lastUserMessage?.content?.text || "";

    let responseText = "";

    if (prompt.includes("EXTRACT_INVOICE")) {
      responseText = JSON.stringify({
        status: "EXTRACTED",
        recipient: "Acme Logistics GmbH",
        iban: "DE89370400440532013000",
        bic: "BYLADEM1001",
        amount: 4750.0,
        currency: "EUR",
        reference: "INV-2026-90412",
        confidence: 0.99,
      });
    } else if (prompt.includes("CHECK_COMPLIANCE")) {
      responseText = JSON.stringify({
        status: "COMPLIANCE_EVALUATED",
        ibanValid: true,
        country: "DE",
        sanctionsMatch: false,
        velocityRisk: false,
        riskScore: 12,
        action: "RECOMMEND_APPROVAL",
      });
    } else if (prompt.includes("TREASURY_DECISION")) {
      responseText = JSON.stringify({
        status: "TREASURY_POLICY_APPLIED",
        tier: "MANAGER_APPROVAL_REQUIRED",
        reason: "Amount €4,750.00 exceeds single-signature threshold (€1,000.00)",
        liquiditySufficient: true,
      });
    } else {
      responseText = `[FlowGuard Financial Multi-Agent]: Processed instruction. Query: "${prompt.substring(0, 100)}"`;
    }

    return {
      items: [ModelMessageItem.rehydrate({ text: responseText })],
      tokenUsage: {
        inputTokens: 120,
        outputTokens: 85,
        totalTokens: 205,
      },
      rowResponse: {
        runner: "FinanceInferenceRunner",
        model: input.model,
      },
    };
  }

  async *stream(input: InferenceInput): AsyncGenerator<SemanticEvent> {
    yield SemanticEvent.create("inference.output", input.model, await this.run(input));
  }
}
