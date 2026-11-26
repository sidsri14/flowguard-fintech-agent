import {
  createHuman,
  ModelMessageItem,
  SituationContext,
  SituationHandler,
  SituationProcessor,
  SituationSpecification,
} from "@mozaik-ai/core";

export class UserFeedbackSpecification extends SituationSpecification {
  isSatisfiedBy(context: SituationContext): boolean {
    return context.event.type === "model.answer" || context.event.type === "treasury.decision";
  }
}

export class UserFeedbackRenderer implements SituationProcessor {
  apply(context: SituationContext): void {
    if (context.event.type === "model.answer") {
      const { answer } = context.event.payload as { answer: ModelMessageItem };
      console.log(`[User Notification]: ${answer.content.text}`);
    } else if (context.event.type === "treasury.decision") {
      const payload = context.event.payload as any;
      console.log(`[Treasury Alert to User]: Draft ${payload.draftId} -> Status: ${payload.settlementStatus} (Tier: ${payload.tier})`);
    }
  }
}

export const userFeedbackHandler: SituationHandler = {
  specification: new UserFeedbackSpecification(),
  processor: new UserFeedbackRenderer(),
};

export const user = createHuman({
  name: "TreasuryOperator",
  capabilities: ["submit_invoice", "review_held_payments"],
  handlers: [userFeedbackHandler],
});
