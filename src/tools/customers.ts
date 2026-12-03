import { z } from "zod";

import type { ErplyBooksClient } from "../client.js";
import type { Customer } from "../types/customers.js";
import {
  optionalBoolean,
  optionalNonNegativeInt,
  optionalNumber,
  optionalObjectArray,
  optionalPositiveInt,
  optionalString,
  optionalYmd,
  parseToolArgs,
  positiveInt,
} from "../validation/tool-args.js";
import { jsonToolResult, mutationToolResult, unwrapListEnvelope } from "./list-response.js";

const listCustomersSchema = z.object({
  keyword: optionalString,
  code: optionalString,
  id: optionalPositiveInt,
  noSuppliers: optionalBoolean,
  noCustomers: optionalBoolean,
  includeEmployees: optionalBoolean,
  changedSinceDate: optionalYmd,
  partnerCustomerId: optionalString,
  sort: optionalString,
  start: optionalNonNegativeInt,
  limit: optionalPositiveInt,
});

const customerInfoFields = {
  code: optionalString,
  registrationCode: optionalString,
  legalAddress: optionalString,
  legalCountryCode: optionalString,
  legalPostcode: optionalString,
  deadlineDays: optionalNumber,
  discount: optionalNumber,
  penalty: optionalNumber,
  referenceNumber: optionalString,
  supplierReferenceNumber: optionalString,
  vatNumber: optionalString,
  actualAddress: optionalString,
  actualPostcode: optionalString,
  actualCountryCode: optionalString,
  email: optionalString,
  phone1: optionalString,
  phone2: optionalString,
  fax: optionalString,
  website: optionalString,
  contactPersonId: optionalPositiveInt,
  contactPersonName: optionalString,
  contactPersonEmail: optionalString,
  contactPersonPhone: optionalString,
  info: optionalString,
  partnerCustomerId: optionalString,
  partnerSupplierId: optionalString,
  customer: optionalBoolean,
  supplier: optionalBoolean,
  entityTypeCode: optionalString,
  bankName: optionalString,
  bankAccountNumber: optionalString,
  bankIban: optionalString,
  bankSwift: optionalString,
  bankIdentificator: optionalString,
  attributes: optionalObjectArray,
};

const createCustomerSchema = z
  .object({
    name: z.string().min(1),
    ...customerInfoFields,
  })
  .passthrough();

const updateCustomerSchema = z
  .object({
    customerId: positiveInt,
    name: optionalString,
    ...customerInfoFields,
  })
  .passthrough();

const customerInfoInputProperties = {
  name: { type: "string", description: "Customer/supplier name" },
  code: { type: "string", description: "Customer/supplier code" },
  registrationCode: { type: "string", description: "Company registration code" },
  legalAddress: { type: "string", description: "Legal address" },
  legalCountryCode: { type: "string", description: "Legal country code" },
  legalPostcode: { type: "string", description: "Legal postcode" },
  deadlineDays: { type: "number", description: "Payment deadline in days" },
  discount: { type: "number", description: "Default discount percent" },
  penalty: { type: "number", description: "Late-payment penalty" },
  referenceNumber: { type: "string", description: "Customer reference number" },
  supplierReferenceNumber: { type: "string", description: "Supplier reference number" },
  vatNumber: { type: "string", description: "VAT number" },
  actualAddress: { type: "string", description: "Actual / postal address" },
  actualPostcode: { type: "string", description: "Actual postcode" },
  actualCountryCode: { type: "string", description: "Actual country code" },
  email: { type: "string" },
  phone1: { type: "string", description: "Mobile phone" },
  phone2: { type: "string", description: "Contact phone" },
  fax: { type: "string" },
  website: { type: "string" },
  contactPersonId: { type: "number", description: "Contact person id" },
  contactPersonName: { type: "string" },
  contactPersonEmail: { type: "string" },
  contactPersonPhone: { type: "string" },
  info: { type: "string", description: "Free-text notes" },
  partnerCustomerId: { type: "string", description: "Partner API customer id" },
  partnerSupplierId: { type: "string", description: "Partner API supplier id" },
  customer: { type: "boolean", description: "Mark as customer" },
  supplier: { type: "boolean", description: "Mark as supplier" },
  entityTypeCode: {
    type: "string",
    description: "ENTITY_TYPE dictionary code (e.g. ENTITY_TYPE_LEGAL)",
  },
  bankName: { type: "string", description: "Bank name" },
  bankAccountNumber: { type: "string", description: "Bank account number" },
  bankIban: { type: "string", description: "IBAN" },
  bankSwift: { type: "string", description: "SWIFT / BIC" },
  bankIdentificator: { type: "string", description: "Bank identifier" },
  attributes: {
    type: "array",
    description: "Attribute list",
    items: { type: "object", additionalProperties: true },
  },
};

const deleteCustomerSchema = z.object({
  customerId: positiveInt,
});

export function createCustomerTools(client: ErplyBooksClient) {
  return {
    erply_list_customers: {
      description:
        "List customers (and optionally suppliers/employees) from Erply Books via GET /customers. Note: GET /customers/v2 returns 405 on current API tokens — this tool uses /customers. Returns { totalCount, items }.",
      inputSchema: {
        type: "object" as const,
        properties: {
          keyword: { type: "string", description: "Free-text search" },
          code: { type: "string", description: "Customer/supplier code" },
          id: { type: "number", description: "Single customer id" },
          noSuppliers: { type: "boolean", description: "Exclude suppliers" },
          noCustomers: { type: "boolean", description: "Exclude customers (suppliers only)" },
          includeEmployees: { type: "boolean", description: "Include employees" },
          changedSinceDate: {
            type: "string",
            description: "Only rows changed on/after this date (YYYY-MM-DD)",
          },
          partnerCustomerId: {
            type: "string",
            description: "Partner-system customer id",
          },
          sort: { type: "string", description: "Sort expression as supported by the API" },
          start: { type: "number", description: "Offset (default 0)" },
          limit: { type: "number", description: "Page size" },
        },
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(listCustomersSchema, params);
        const response = await client.get("/customers", args);
        return jsonToolResult(unwrapListEnvelope<Customer>(response));
      },
    },

    erply_create_customer: {
      description:
        "Create a customer/supplier in Erply Books (POST /customers). Requires name. Sends id: 0 as required by the API. Additional APICustomerInfo fields may be passed through. Returns the created customer JSON.",
      inputSchema: {
        type: "object" as const,
        properties: {
          ...customerInfoInputProperties,
          name: { type: "string", description: "Customer/supplier name (required)" },
        },
        required: ["name"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(createCustomerSchema, params);
        const created = await client.post<Customer>("/customers", { ...args, id: 0 });
        return mutationToolResult(created);
      },
    },

    erply_update_customer: {
      description:
        "Update a customer/supplier (PUT /customers/{customerId}). Requires customerId. Path id wins over any body id. Extra APICustomerInfo fields may be passed through.",
      inputSchema: {
        type: "object" as const,
        properties: {
          customerId: { type: "number", description: "Customer id (required)" },
          ...customerInfoInputProperties,
        },
        required: ["customerId"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(updateCustomerSchema, params);
        const { customerId, ...body } = args;
        const updated = await client.put<Customer>(`/customers/${customerId}`, {
          ...body,
          id: customerId,
        });
        return mutationToolResult(updated);
      },
    },

    erply_delete_customer: {
      description:
        "Delete a customer/supplier by id (DELETE /customers/{customerId}). Destructive — requires an explicit customerId.",
      inputSchema: {
        type: "object" as const,
        properties: {
          customerId: { type: "number", description: "Customer id to delete (required)" },
        },
        required: ["customerId"],
      },
      handler: async (params: unknown) => {
        const args = parseToolArgs(deleteCustomerSchema, params);
        const result = await client.delete(`/customers/${args.customerId}`);
        return mutationToolResult(result);
      },
    },
  };
}
