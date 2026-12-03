import { z } from "zod";

import type { ErplyBooksClient } from "../client.js";
import type { Payment } from "../types/payments.js";
import {
  optionalBoolean,
  optionalIntArray,
  optionalNonNegativeInt,
  optionalNumber,
  optionalPositiveInt,
  optionalString,
  parseToolArgs,
  positiveInt,
  ymdDateString,
} from "../validation/tool-args.js";
import { jsonToolResult, mutationToolResult, unwrapListEnvelope } from "./list-response.js";

/**
 * Public GET /payments prose says PaymentType is required. OpenAPI lists
 * getEverything as a boolean with no description of a complete multi-type list,
 * so a date-only call must not be forwarded as if it were the full range.
 */
const paymentListCompleteness =
  "paymentType is required (one PAYMENT_TYPE dictionary code per call). " +
  "Public GET /payments docs say PaymentType is required, and getEverything is not " +
  "documented as a complete multi-type list, so a date-only call is rejected instead of " +
  "returning the API's incomplete default subset. " +
  "Look up codes with erply_get_dictionary (dictionaryCode PAYMENT_TYPE) and repeat per type. " +
  "start and limit page within that type only; items.length below totalCount means further pages.";

const listPaymentsSchema = z
  .object({
    dateFrom: ymdDateString,
    dateTo: ymdDateString,
    customerId: optionalPositiveInt,
    isIncome: optionalBoolean,
    accountId: optionalPositiveInt,
    documentId: optionalPositiveInt,
    paymentType: z.unknown().nullish(),
    description: optionalString,
    keyword: optionalString,
    documentType: optionalString,
    partnerDocumentId: optionalString,
    getOnlyThoseWithContact: optionalString,
    showOnlyPrepayments: optionalBoolean,
    documentStatusType: optionalString,
    changedSince: optionalString,
    sort: optionalString,
    start: optionalNonNegativeInt,
    limit: optionalPositiveInt,
  })
  .superRefine((args, ctx) => {
    if (typeof args.paymentType !== "string" || args.paymentType.trim() === "") {
      ctx.addIssue({
        code: "custom",
        path: ["paymentType"],
        message: paymentListCompleteness,
      });
    }
  })
  .transform((args) => ({
    ...args,
    paymentType: String(args.paymentType).trim(),
  }));

const paymentWritableFields = {
  invoiceId: optionalPositiveInt,
  customerId: optionalPositiveInt,
  accountId: optionalPositiveInt,
  typeCode: optionalString,
  currencyCode: optionalString,
  referenceNumber: optionalString,
  note: optionalString,
  projectId: optionalPositiveInt,
  originalSum: optionalNumber,
  transactionIdentifier: optionalString,
  transactionEntryId: optionalPositiveInt,
  number: optionalString,
  archivingId: optionalString,
  code: optionalString,
  badDebt: optionalBoolean,
  partnerPaymentId: optionalPositiveInt,
  partnerDocumentId: optionalPositiveInt,
  documentStatusTypeCode: optionalString,
  currencyRate: optionalNumber,
  projects: optionalIntArray,
  parentPaymentId: optionalPositiveInt,
};

const paymentWritableInputProperties = {
  invoiceId: { type: "number", description: "Related invoice/document id" },
  customerId: { type: "number" },
  accountId: { type: "number" },
  typeCode: { type: "string", description: "PAYMENT_TYPE dictionary code" },
  currencyCode: { type: "string" },
  referenceNumber: { type: "string" },
  note: { type: "string" },
  projectId: { type: "number", description: "Project id (preferred over projects)" },
  originalSum: { type: "number", description: "Original payment sum before adjustments" },
  transactionIdentifier: { type: "string", description: "Bank/transaction identifier" },
  transactionEntryId: { type: "number", description: "Linked transaction entry id" },
  number: { type: "string", description: "Payment or document number" },
  archivingId: { type: "string", description: "Archiving identifier" },
  code: { type: "string", description: "Document code" },
  badDebt: { type: "boolean", description: "Mark as bad debt" },
  partnerPaymentId: { type: "number", description: "Partner API payment id" },
  partnerDocumentId: { type: "number", description: "Partner API document id" },
  documentStatusTypeCode: {
    type: "string",
    description: "DOCUMENT_STATUS_TYPE dictionary code",
  },
  currencyRate: { type: "number", description: "Currency exchange rate" },
  projects: {
    type: "array",
    description: "Project ids (deprecated in the API; prefer projectId)",
    items: { type: "number" },
  },
  parentPaymentId: { type: "number", description: "Parent payment id" },
};

const createPaymentSchema = z
  .object({
    opDate: ymdDateString,
    sumPaid: z.coerce.number(),
    ...paymentWritableFields,
  })
  .passthrough();

const updatePaymentSchema = z
  .object({
    paymentId: positiveInt,
    opDate: optionalString,
    sumPaid: optionalNumber,
    ...paymentWritableFields,
  })
  .passthrough();

const deletePaymentSchema = z.object({
  paymentId: positiveInt,
});

export function createPaymentTools(client: ErplyBooksClient) {
  return {
    erply_list_payments: {
      description:
        "List confirmed Erply Books payments of one payment type (GET /payments). " +
        "Requires dateFrom, dateTo, and paymentType. " +
        `${paymentListCompleteness} ` +
        "Does not include unmatched bank-import rows — use erply_list_pending_payments for the Bank Import feed. " +
        "Note: some Erply Books price plans return HTTP 409 (MODULE_PAID_MONEY_REPORT) for this endpoint. Returns { totalCount, items } when available.",
      inputSchema: {
        type: "object" as const,
        properties: {
          dateFrom: { type: "string", description: "Start date YYYY-MM-DD (required)" },
          dateTo: { type: "string", description: "End date YYYY-MM-DD (required)" },
          customerId: { type: "number", description: "Filter by customer id" },
          isIncome: { type: "boolean", description: "Income vs outgoing when supported" },
          accountId: { type: "number", description: "Bank/cash account id" },
          documentId: { type: "number", description: "Related document id" },
          paymentType: {
            type: "string",
            description:
              "PAYMENT_TYPE dictionary code (required). One type per call. A date-only call is rejected. Look up codes with erply_get_dictionary.",
          },
          description: { type: "string", description: "Description filter" },
          keyword: { type: "string", description: "Free-text search" },
          documentType: { type: "string", description: "Related document type filter" },
          partnerDocumentId: { type: "string", description: "Partner-system document id" },
          getOnlyThoseWithContact: {
            type: "string",
            description:
              "Restrict to payments that have a contact (OpenAPI type is string, not boolean)",
          },
          showOnlyPrepayments: { type: "boolean", description: "Only prepayment payments" },
          documentStatusType: {
            type: "string",
            description: "DocumentStatusType dictionary code (e.g. STATUS_CONFIRMED)",
          },
          changedSince: {
            type: "string",
            description: "Incremental sync cursor (OpenAPI type is string)",
          },
          sort: { type: "string", description: "Sort expression" },
          start: {
            type: "number",
            description: "Offset within this paymentType (API default when omitted, commonly 0)",
          },
          limit: { type: "number", description: "Page size within this paymentType" },
        },
        required: ["dateFrom", "dateTo", "paymentType"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(listPaymentsSchema, params);
        const response = await client.get("/payments", args);
        return jsonToolResult(unwrapListEnvelope<Payment>(response));
      },
    },

    erply_create_payment: {
      description:
        "Create a payment (POST /payments). Requires opDate (YYYY-MM-DD) and sumPaid. Sends id: 0. " +
        "Pass invoiceId to link the payment to an invoice/sales order immediately. Some price plans return HTTP 409 (MODULE_PAID_MONEY_REPORT). Extra APIPaymentInfo fields may be passed through.",
      inputSchema: {
        type: "object" as const,
        properties: {
          opDate: { type: "string", description: "Payment date YYYY-MM-DD (required)" },
          sumPaid: { type: "number", description: "Amount paid (required)" },
          ...paymentWritableInputProperties,
        },
        required: ["opDate", "sumPaid"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(createPaymentSchema, params);
        const created = await client.post<Payment>("/payments", { ...args, id: 0 });
        return mutationToolResult(created);
      },
    },

    erply_update_payment: {
      description:
        "Update a payment (PUT /payments/{paymentId}). Requires a real paymentId. Path id wins over body id. " +
        "A pending-feed pendingPaymentId is not a payment id (409 Ei leidnud 'payment'). " +
        "When a real payment exists, pass invoiceId together with opDate, sumPaid, typeCode, accountId, customerId, and currencyCode to change invoice balances.",
      inputSchema: {
        type: "object" as const,
        properties: {
          paymentId: { type: "number", description: "Payment id (required)" },
          opDate: { type: "string", description: "Payment date YYYY-MM-DD" },
          sumPaid: { type: "number", description: "Amount paid" },
          ...paymentWritableInputProperties,
        },
        required: ["paymentId"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(updatePaymentSchema, params);
        const { paymentId, ...body } = args;
        const updated = await client.put<Payment>(`/payments/${paymentId}`, {
          ...body,
          id: paymentId,
        });
        return mutationToolResult(updated);
      },
    },

    erply_delete_payment: {
      description:
        "Delete a payment by id (DELETE /payments/{paymentId}). Destructive — requires an explicit paymentId. Some plans return HTTP 409.",
      inputSchema: {
        type: "object" as const,
        properties: {
          paymentId: { type: "number", description: "Payment id to delete (required)" },
        },
        required: ["paymentId"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(deletePaymentSchema, params);
        const result = await client.delete(`/payments/${args.paymentId}`);
        return mutationToolResult(result);
      },
    },
  };
}
