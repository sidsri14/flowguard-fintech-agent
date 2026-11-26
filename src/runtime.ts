import { defineRuntime, RuntimeState } from "@mozaik-ai/core";
import {
  RawInvoiceInput,
  ExtractedPaymentDraft,
  ComplianceCheckResult,
  TreasuryDecision,
} from "./domain/payment.js";

export class FlowGuardState extends RuntimeState {
  public invoices: RawInvoiceInput[] = [];
  public drafts: ExtractedPaymentDraft[] = [];
  public complianceChecks: Map<string, ComplianceCheckResult> = new Map();
  public decisions: Map<string, TreasuryDecision> = new Map();
  public auditLog: Array<{ timestamp: string; event: string; details: any }> = [];

  constructor(public readonly treasuryLimitEur: number = 25000) {
    super();
  }

  logAudit(event: string, details: any) {
    this.auditLog.push({
      timestamp: new Date().toISOString(),
      event,
      details,
    });
  }
}

export const {
  initializeRuntime,
  resolveRuntime,
  resolveParticipant,
  join,
  leave,
  sendMessage,
  sendEvent,
  runLoop,
} = defineRuntime<FlowGuardState>();
