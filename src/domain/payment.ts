export interface RawInvoiceInput {
  invoiceId: string;
  vendorName: string;
  rawText: string;
  receivedAt: string;
}

export interface ExtractedPaymentDraft {
  draftId: string;
  invoiceId: string;
  recipientName: string;
  recipientIBAN: string;
  recipientBIC?: string;
  amount: number;
  currency: string;
  reference: string;
  extractedAt: string;
}

export interface ComplianceCheckResult {
  draftId: string;
  ibanValid: boolean;
  country: string;
  sanctionMatch: boolean;
  velocityRiskFlag: boolean;
  riskScore: number; // 0 - 100
  notes: string[];
  checkedAt: string;
}

export type ApprovalTier = "AUTO_APPROVED" | "MANAGER_APPROVAL_REQUIRED" | "CFO_APPROVAL_REQUIRED" | "REJECTED";

export interface TreasuryDecision {
  draftId: string;
  tier: ApprovalTier;
  approved: boolean;
  settlementStatus: "PENDING_EXECUTION" | "HELD_FOR_REVIEW" | "EXECUTED_SANDBOX" | "REJECTED";
  transactionHash?: string;
  decisionNotes: string;
  decidedAt: string;
}
