/**
 * TRANSACTION_TYPE dictionary codes (API Dictionary, `APITransactionEntryInfo.typeCode`).
 * Optional filter for `GET /transaction_entries` via `typeCode`.
 */
export const ERPLY_TRANSACTION_TYPES = [
  "INVOICE_TRANSACTION",
  "PURCHASE_INVOICE_TRANSACTION",
  "PAYMENT_TRANSACTION",
  "PURCHASE_INVOICE_PAYMENT_TRANSACTION",
  "DIRECT_TRANSACTION",
  "SALARY_TRANSACTION",
  "VACATION_TRANSACTION",
  "AUTOMATIC_TRANSACTION",
  "MONEY_OUT_TRANSACTION",
  "MONEY_IN_TRANSACTION",
  "REVENUE_TAXES_TRANSACTION",
  "DEPRECIATION_TRANSACTION",
  "SALARY_TAXES_TRANSACTION",
  "ARCHIVED_TRANSACTION",
] as const;

export type ErplyTransactionType = (typeof ERPLY_TRANSACTION_TYPES)[number];

/**
 * Document status enum values (`APITransactionEntryV2Info.documentStatusType`).
 */
export const ERPLY_DOCUMENT_STATUS_TYPES = [
  "STATUS_CONFIRMED",
  "STATUS_NOT_CONFIRMED",
  "STATUS_PENDING",
  "STATUS_LOCKED",
  "STATUS_UNSUCCESSFUL",
  "STATUS_FAIL",
  "STATUS_CONFIRMED_OPENED",
  "STATUS_CONFIRMED_PAID",
  "STATUS_REJECTED",
  "STATUS_POTENTIAL_FAIL",
  "STATUS_PAID",
  "STATUS_PAID_LOCKED",
  "STATUS_ARCHIVED",
  "STATUS_PENDING_IMAP",
  "STATUS_ON_HOLD",
  "STATUS_ON_TRACK",
  "STATUS_AT_RISK",
  "STATUS_NOT_STARTED",
  "STATUS_CLOSED",
  "STATUS_BLOCKED",
  "STATUS_RECEIVED",
  "STATUS_PROCESSING",
  "STATUS_MATCHING_SUCCESSFUL",
  "STATUS_MATCHING_PARTIALLY_SUCCESSFUL",
  "STATUS_MATCHED",
  "STATUS_RUNNING",
  "STATUS_FINISHED",
] as const;

export type ErplyDocumentStatusType = (typeof ERPLY_DOCUMENT_STATUS_TYPES)[number];

/** Ledger line on a transaction entry (`APIAccountEntryFullInfoV2`). */
export interface TransactionAccountEntry {
  id?: number;
  accountId?: number;
  accountNumber?: string;
  description?: string;
  debitSum?: number;
  creditSum?: number;
  projectId?: number;
  taxRateId?: number;
  [key: string]: unknown;
}

/** Journal / transaction entry from `/transaction_entries`. */
export interface TransactionEntry {
  id?: number;
  opDate?: string;
  date?: string;
  typeCode?: string;
  description?: string;
  sum?: number;
  projectId?: number;
  documentId?: number;
  taxRateId?: number;
  percent?: number;
  code?: string;
  documentStatusTypeCode?: string;
  /** Enum status (`APITransactionEntryV2Info.documentStatusType`); prefer `documentStatusTypeCode`. */
  documentStatusType?: string;
  accountEntries?: TransactionAccountEntry[];
  [key: string]: unknown;
}
