# Erply Books MCP Server

Open-source [Model Context Protocol](https://modelcontextprotocol.io) server for the
[Erply Books accounting API](https://www.erplybooks.com/api/).

It exposes organisation, master data, invoices, payments, ledger/transactions, reports,
and create/update/delete mutations as **`erply_`-prefixed MCP tools** over **stdio**,
so AI assistants (Cursor, Claude Desktop, etc.) can work with an Erply Books company
without the hosted SaaS product.

> **Status: read + write MVP.** Auth, HTTP client, read tools, and core mutations ship
> in this package. Track product work in the GitLab milestone *Erply Books*
> (`werkstatt.ee/e-financials-mcp`); this GitHub repo is the OSS code host.

## Hosted: werkzeug.ee

No install needed. [Sign up](https://werkzeug.ee/dashboard/signup) at
[werkzeug.ee](https://werkzeug.ee), get your personal company connector URL
(`https://werkzeug.ee/mcp/c/<id>`) and paste it into Claude, ChatGPT, Cursor, or
Grok Bot as a remote MCP server.
Client-by-client steps: [werkzeug.ee/docs](https://werkzeug.ee/docs/). Erply Books
setup: [werkzeug.ee/docs#erply](https://werkzeug.ee/docs/#erply).

Prefer to run it yourself over **stdio**? See [Prerequisites](#prerequisites) and
[Quick start](#quick-start) below.

## Prerequisites

- **Node.js 20+** (see `package.json` `engines`; native `fetch`; Vitest 4 / CI use Node 20 and 22).
- An **Erply Books** organisation and **API token**.

### API token

Create or manage tokens in the Erply Books UI (settings / API access — see
[Erply Books API docs](https://www.erplybooks.com/api/)). Tokens often require an
**IP allowlist**: the machine that runs this MCP server must be listed, or requests
will fail (typically HTTP 401/403).

## Quick start

```bash
git clone https://github.com/werkstatt-jasper/erply-books-mcp.git
cd erply-books-mcp
cp .env.example .env   # set ERPLY_BOOKS_API_TOKEN
npm install
npm run build
npm start              # MCP server on stdio
```

## Environment variables

Copy `.env.example` to `.env` and fill in values. The server loads `.env` via
`dotenv/config` at startup. **Never commit `.env`** (it is gitignored).

| Variable | Required | Description |
|----------|----------|-------------|
| `ERPLY_BOOKS_API_TOKEN` | Yes | API token sent as `X-API-TOKEN`. |
| `ERPLY_BOOKS_API_BASE_URL` | No | Base URL without trailing slash. Default: `https://api.erplybooks.com/api`. |
| `ERPLY_BOOKS_HTTP_MAX_RETRIES` | No | Extra attempts for transient failures (network, 408, 429, 5xx). Default: `0` (off). |
| `ERPLY_BOOKS_HTTP_RETRY_BASE_MS` | No | Base delay in ms for exponential backoff. Default: `500`. |
| `ERPLY_BOOKS_REQUEST_TIMEOUT_MS` | No | Per-request timeout in ms. Default: `30000`. |
| `LOG_LEVEL` | No | Pino level on **stderr**: `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`. Default: `info`. |

Structured logs go to **stderr** only. **stdout** is reserved for MCP JSON-RPC.

## MCP host configuration

Point your MCP client at the built server (`dist/index.js`).

**Cursor** (`~/.cursor/mcp.json` or project `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "erply-books": {
      "command": "node",
      "args": ["/absolute/path/to/erply-books-mcp/dist/index.js"],
      "env": {
        "ERPLY_BOOKS_API_TOKEN": "your_api_token"
      }
    }
  }
}
```

**Claude Desktop** — same `mcpServers` shape in the app config
(`claude_desktop_config.json` on your OS), with an absolute path to `dist/index.js`.

If `.env` is populated and the working directory is the project root, `npm start`
picks up credentials without duplicating them in the MCP client `env` block.

## Architecture

```mermaid
flowchart LR
  subgraph host [MCP_host]
    Client[Cursor_or_Claude]
  end
  subgraph mcp [erply_books_mcp]
    Server[stdio_MCP_server]
    HttpClient[ErplyBooksClient]
  end
  subgraph erply [Erply_Books]
    API[api.erplybooks.com]
  end
  Client <-->|stdio_JSON_RPC| Server
  Server --> HttpClient
  HttpClient -->|"HTTPS_X-API-TOKEN"| API
```

## Authentication

Unlike RIK e-Financials (HMAC), Erply Books uses a **bearer-style header**:

1. **`X-API-TOKEN`** — value of `ERPLY_BOOKS_API_TOKEN`.
2. **`Content-Type: application/json`** for request bodies.
3. **`User-Agent`** — package-identifying UA from this server.

### IP allowlist

If the API rejects calls after a valid-looking token:

1. Confirm the token is active in Erply Books.
2. Add the **egress IP** of the host running the MCP server to the token allowlist.
3. Retry; persistent 401/403 with an allowlisted IP usually means a wrong or revoked token.

## Tools

All tool results are JSON in MCP text content blocks. List tools return
`{ totalCount, items }` (organisation blob stripped). Mutations return the API body;
HTTP 204 becomes `{ ok: true }`. Creates send **`id: 0`** as required by Erply Books.

Some endpoints return **HTTP 409** with an HTML body naming a **`MODULE_*`** code when
the org price plan lacks that feature. Tools still ship; clients should surface the
structured `ErplyBooksApiError`.

### Organisation

| Tool | API | Required |
|------|-----|----------|
| `erply_get_organisation` | `GET /organisation` | — |
| `erply_list_organisations` | `GET /organisation/all` | — |
| `erply_get_goerp_token` | `GET /organisation/get_goerp_token` | — |
| `erply_is_key_valid` | `GET /organisation/is_key_valid` | — |
| `erply_is_token_valid` | `GET /organisation/is_token_valid` | — |
| `erply_list_last_history_actions` | `GET /organisation/last_history_action` | — |
| `erply_list_organisation_terms` | `GET /organisation/terms` | — |

### Accounts

| Tool | API | Required |
|------|-----|----------|
| `erply_list_accounts` | `GET /accounts` | — |
| `erply_create_account` | `POST /accounts` | `number`, `name` |
| `erply_update_account` | `PUT /accounts/{accountId}` | `accountId` |
| `erply_delete_account` | `DELETE /accounts/{accountId}` | `accountId` |

### Tax rates

| Tool | API | Required |
|------|-----|----------|
| `erply_list_tax_rates` | `GET /tax_rates` | — |
| `erply_create_tax_rate` | `POST /tax_rates` | `name`, `percent` |
| `erply_update_tax_rate` | `PUT /tax_rates/{taxRateId}` | `taxRateId` |
| `erply_delete_tax_rate` | `DELETE /tax_rates/{taxRateId}` | `taxRateId` |

### Customers

| Tool | API | Required |
|------|-----|----------|
| `erply_list_customers` | `GET /customers` | — |
| `erply_create_customer` | `POST /customers` | `name` |
| `erply_update_customer` | `PUT /customers/{customerId}` | `customerId` |
| `erply_delete_customer` | `DELETE /customers/{customerId}` | `customerId` |
| `erply_create_customer_v2` | `POST /customers/v2` | `name` |
| `erply_update_customer_v2` | `PUT /customers/v2/{customerId}` | `customerId` |
| `erply_delete_customers` | `POST /customers/delete` | `customerId` |
| `erply_mark_customer_anonymous` | `PUT /customers/mark_as_anonymous/{customerId}` | `customerId` |
| `erply_update_all_customer_tax_rates` | `POST /customers/update_all_tax_rate` | `wrongTaxRateId`, `correctTaxRateId` |

Note: `GET /customers/v2` returns **405** on current tokens — list uses `/customers`.
`POST /customers/v2` and `PUT /customers/v2/{id}` work. `erply_delete_customers`
is the POST-based alternate to `erply_delete_customer`.
`erply_mark_customer_anonymous` is destructive and irreversible.
`erply_list_customers` accepts optional `partnerCustomerId` and `changedSinceDate`
(`YYYY-MM-DD`) for incremental sync.

#### Customer bank accounts

| Tool | API | Required |
|------|-----|----------|
| `erply_list_customer_bank_accounts` | `GET /customers/bank_accounts/{customerId}` | `customerId` |
| `erply_get_customer_bank_account` | `GET /customers/bank_accounts/{bankAccountId}/customerId/{customerId}` | `bankAccountId`, `customerId` |
| `erply_create_customer_bank_account` | `POST /customers/bank_accounts/{customerId}` | `customerId` |
| `erply_update_customer_bank_account` | `PUT /customers/bank_accounts/{customerId}` | `customerId`, `bankAccountId` |
| `erply_delete_customer_bank_account` | `DELETE /customers/bank_accounts/{bankAccountId}/customerId/{id}` | `bankAccountId`, `customerId` |

Creates send `id: 0` and default `entityId` to `customerId` (needed for the row
to persist). PUT is a **full replace** — resend `iban` / `accountNumber` /
`bankName` or they are cleared. The single-get path often returns a stub with
`id: 0`; prefer the list tool.

#### Customer balances / report

| Tool | API | Required |
|------|-----|----------|
| `erply_get_entity_balance` | `GET /customers/entity_balance` | `entityIds` |
| `erply_get_project_balance` | `GET /customers/project_balance` | `projectIds` |
| `erply_get_customer_report` | `GET /customers/report/{customerId}` | `customerId` |

`entityIds` / `projectIds` accept a comma-separated string or a number array.
Balance endpoints return a JSON array (often empty). The customer report returns
a list envelope `{ items, totalCount, organisation }`.

### Invoices / documents

| Tool | API | Required |
|------|-----|----------|
| `erply_list_invoices` | `GET /invoices` | `dateFrom`, `dateTo`, `documentType` |
| `erply_get_invoice` | `GET /invoices/{documentId}` | `documentId` |
| `erply_create_invoice` | `POST /invoices` | `typeCode`, `date`, and `customerId` or `customer` |
| `erply_update_invoice` | `PUT /invoices/{documentId}` | `documentId` |
| `erply_delete_invoice` | `DELETE /invoices/{invoiceId}` | `invoiceId` |
| `erply_get_invoice_pdf` | `GET /invoices/pdf/v2/{documentId}` | `documentId` |
| `erply_send_invoice_email` | `POST /invoices/email/simple` | `documentId`, `receiver` |
| `erply_get_einvoice` | `GET /invoices/einvoice` | `documentIds` |
| `erply_send_einvoices` | `POST /invoices/send_einvoices` | `documentIds` |
| `erply_confirm_invoices` | `POST /invoices/confirm_invoices` | `ids` (status defaults to `STATUS_CONFIRMED`; `attachmentId` rejected) |
| `erply_list_partner_invoices` | `GET /invoices/partner` | `dateFrom`, `dateTo` |
| `erply_create_partner_invoice` | `POST /invoices/partner` | `typeCode`, `date`, and `customerId` or `customer` |
| `erply_create_recurring_invoice` | `POST /invoices/recurring` | `copyFromDocumentId` |
| `erply_update_recurring_invoice` | `PUT /invoices/recurring/{documentId}` | `documentId` |

`documentType` / `typeCode` use [API Dictionary](https://www.erplybooks.com/api-dictionary/)
codes (e.g. `DOCUMENT_SELL`, `DOCUMENT_POS_SELL`). Optional query `registrationCode` on
create/update/delete. Prefer **v2 JSON** PDF (`erply_get_invoice_pdf`); v1 returns binary
bytes as base64. `documentIds` / `ids` accept a comma-separated string or a number array.

`erply_list_invoices` and `erply_list_partner_invoices` accept incremental sync
(`changedSinceDate`, `YYYY-MM-DD`), status filters (`documentStatusType`,
`showOnlyPrepayments`, `showOnlyNotConfirmedPayments`, `isOverdueInvolved`;
partner list also has `getUnpaid`), and `getRows` plus `detailed` to include
line rows in the list response.

#### Invoice sending / import

| Tool | API | Required |
|------|-----|----------|
| `erply_get_invoice_pdf_v1` | `GET /invoices/pdf/{documentId}` | `documentId` |
| `erply_send_invoice_email_by_hash` | `POST /invoices/email/{hash}` or `/{hash}/{documentId}` | `hash` |
| `erply_import_invoices_file` | `POST /invoices/import/file` | `fileBase64`, `fileName` |
| `erply_import_invoices_formsubmit` | `POST /invoices/import/formsubmit` | `fileBase64`, `fileName` |
| `erply_send_erply_invoice` | `POST /invoices/send_erply_invoice/{documentId}` | `documentId` |
| `erply_send_erply_invoices` | `POST /invoices/send_erply_invoices` | `ids` or `partnerDocumentIds` |

CSV import query options include `encoding`, `dateFormatCode`, `separatorField`,
`decimalSeparator`, `useDot`, `detectDateFormatAutomatically`, `projectId`,
`type`, `typeCode`, `opDate`, `order`, `includeHeader`, `syncWarehouse`, and
`getPreview`. Prefer `getPreview=true` until the mapping looks correct. Import
responses are `text/html`. `fileBase64`/`fileName` map to the multipart `file`
field (file) or `filename`/`base64` (formsubmit).

#### Invoice workflow

| Tool | API | Required |
|------|-----|----------|
| `erply_add_invoice_attribute` | `POST /invoices/add_attribute` | `documentId` |
| `erply_add_invoice_dimension` | `POST /invoices/add_dimension` | — |
| `erply_add_invoice_document_connection` | `POST /invoices/add_document_connection` | `documentId`, `baseDocumentId` |
| `erply_add_invoice_opposite` | `POST /invoices/add_opposite` | — |
| `erply_add_invoice_to_queue` | `POST /invoices/add_to_queue` | — |
| `erply_delete_invoice_via_post` | `POST /invoices/delete` | `id` |
| `erply_delete_invoices_multiple_and_payments` | `POST /invoices/delete_multiple_and_payments` | — |
| `erply_forward_invoice_to_user` | `POST /invoices/forward_to_user` | `userId` |
| `erply_override_invoice_fields` | `POST /invoices/override` | `documentIds`, `fieldName` |
| `erply_prepare_invoice_rows` | `POST /invoices/prepare_rows` | `baseDocumentId` |
| `erply_split_invoice_rows` | `POST /invoices/split_rows` | — |
| `erply_update_invoice_split_rows` | `PUT /invoices/split_rows/{documentId}` | `documentId` |
| `erply_use_invoice_prepayment` | `POST /invoices/use_prepayment` | `documentId` |
| `erply_delete_partner_invoice` | `DELETE /invoices/partner` | `invoiceId` |
| `erply_update_partner_invoice` | `PUT /invoices/partner/{documentId}` | `documentId` |
| `erply_delete_invoice_row` | `DELETE /invoices/{documentId}/rows/{articleRowId}` | `documentId`, `articleRowId` |
| `erply_remove_invoice_lock` | `POST /invoices/remove_lock/{documentId}` | `documentId` |

Opposite/split/partner-update bodies accept extra spec fields via passthrough. `erply_delete_invoice_via_post` is the POST alias of `erply_delete_invoice`. Destructive tools require an explicit id.

#### Invoice templates / numbering / history

| Tool | API | Required |
|------|-----|----------|
| `erply_list_invoice_templates` | `GET /invoices/templates` | — |
| `erply_get_invoice_template` | `GET /invoices/templates/{documentInfoId}` | `documentInfoId` |
| `erply_create_invoice_template` | `POST /invoices/templates` | `documentName`, `languageCode` |
| `erply_update_invoice_template` | `PUT /invoices/templates/{documentInfoId}` | `documentInfoId` |
| `erply_delete_invoice_template` | `DELETE /invoices/templates/{documentInfoId}` | `documentInfoId` |
| `erply_get_invoice_history` | `GET /invoices/history` | `documentId` |
| `erply_get_next_invoice_number` | `GET /invoices/new_number` | `typeCode` |
| `erply_check_invoice_number` | `POST /invoices/new_number` | `number` |
| `erply_list_parsed_invoice_validations` | `GET /invoices/parsed_invoice_info_validation` | `documentType`, `year`, `month` |

`languageCode` must be a `LANGUAGE_*` dictionary code (`LANGUAGE_EN`). ISO
`en`/`et` 404s on list and 409s on create. After delete, GET may still return
the object; the list no longer includes it.

`erply_get_next_invoice_number` sends `date` as `YYYY-MM-DDTHH:mm:ss` (bare
`YYYY-MM-DD` 409s). `erply_check_invoice_number` accepts `YYYY-MM-DD` and
returns `exists` + `existingDocumentId`. History and parsed-validation GETs
return a JSON array, not a list envelope.

### Payments

| Tool | API | Required |
|------|-----|----------|
| `erply_list_payments` | `GET /payments` | `dateFrom`, `dateTo`, `paymentType` (one `PAYMENT_TYPE`; confirmed payments only) |
| `erply_create_payment` | `POST /payments` | `opDate`, `sumPaid` |
| `erply_update_payment` | `PUT /payments/{paymentId}` | `paymentId` |
| `erply_delete_payment` | `DELETE /payments/{paymentId}` | `paymentId` |
| `erply_import_payment` | `POST /payments/import` | `date`, `amount`, `typeCode` |
| `erply_save_all_payment_imports` | `POST /payments/save_all_payments` | `items` |
| `erply_connect_payment_with_documents` | `POST /payments/connect_payment_with_documents` | payment id + `linkedInvoiceInfo` (or `invoiceId` / `invoiceNumber`) |
| `erply_list_pending_payments` | `GET /payments/pending_payments` | — (unmatched bank-import rows; `dateFrom`/`dateTo` optional) |
| `erply_settle_prepayments` | `POST /payments/settle_prepayments` | `paymentId`, `paymentId2`, or `ids` |
| `erply_sepa_payments` | `POST /payments/sepa_payments/json_format` | — |
| `erply_bank_import` | `POST /payments/bank_import` | `fileBase64`, `fileName` |
| `erply_bank_import_v2` | `POST /payments/bank_import/v2` | `fileBase64`+`fileName` or `attachmentId` |

`erply_list_payments` returns confirmed payments for one `paymentType` only. `dateFrom`, `dateTo`, and `paymentType` are required. The public [payments](https://www.erplybooks.com/api/payments/) page says PaymentType is required. `getEverything` is a boolean on that page and in the OpenAPI spec with no description of a complete multi-type list, so the tool does not send it. A date-only call is rejected instead of returning the API's incomplete default subset. Codes come from `erply_get_dictionary` (`PAYMENT_TYPE`); repeat the call per type. `start` and `limit` page within that type. `items.length` below `totalCount` means further pages of the same type. Optional filters include `keyword`, `documentType`, `partnerDocumentId`, `getOnlyThoseWithContact` (string, per the OpenAPI type), `showOnlyPrepayments`, `documentStatusType`, and `changedSince` (string).

`erply_bank_import` uses multipart. `erply_bank_import_v2` posts JSON `APIBankImportInfo` (nested `apiAttachmentInfo`); tool args `getEverything` / `getMissing` / `separatorField` map to API `everything` / `missing` / `separator`.

#### Bank-import reconciliation

There are two different payment objects. Do not mix their identifiers.

##### Real payments (API-created)

`POST /payments` (`erply_create_payment`) and `POST /payments/import` (`erply_import_payment`) typically return a **real** `paymentId` (often equal to the import `id`). Those rows are **not** the Bank Import pending feed.

To apply a real payment to an invoice, use `erply_update_payment` with that `paymentId` plus `invoiceId`, `opDate`, `sumPaid`, `typeCode`, `accountId`, `customerId`, and `currencyCode`. Verified on Demo testbaas: after this, `GET /invoices/{id}` shows updated `sumPaid` / `sumLeftToPay`.

```json
// erply_update_payment — real paymentId only
{
  "paymentId": 120662763,
  "opDate": "2026-08-11",
  "sumPaid": 100,
  "invoiceId": 83896219,
  "typeCode": "OTHER_INCOMING_PAYMENT",
  "accountId": 1307870,
  "customerId": 15709235,
  "currencyCode": "CURRENCY_EUR"
}
```

After this, `GET /invoices/83896219` returns `sumPaid: 100`, `sumLeftToPay: 0`.

`pendingPaymentId` is **not** a payment id. Passing it to `erply_update_payment` returns **409** `Ei leidnud 'payment'`. Do not create a synthetic duplicate payment as a workaround.

##### Pending bank-import rows (`paymentId: 0`)

The Bank Import UI (`/bankimport`) lists unmatched rows from `GET /payments/pending_payments` (`erply_list_pending_payments`). There is no `GET /payments/import` (live **405**). `erply_list_payments` returns confirmed payments only.

On Demo testbaas those pending rows have `paymentId: 0`, `invoiceId: 0`, `importValidated: false`. A `pendingPaymentId` may be present; it still is not a payment id.

**No persistent API flow is currently verified** for converting a pending row into a real payment linked to an invoice. Treat HTTP 200 or response-only `importValidated: true` as a preview, not success. Close that gap only when all three postconditions pass:

1. the pending row is gone or `importValidated` when re-listed
2. the invoice `sumPaid` / `sumLeftToPay` change
3. a confirmed payment appears on `GET /payments`

Tenant setting **Save payments from bank import automatically** is enabled on Demo testbaas and was enabled during the failed probes; a missing prerequisite does not explain the gap. See GitLab [#190](https://gitlab.com/werkstatt.ee/e-financials-mcp/-/issues/190) (E51).

Typical accountant steps and what they actually do:

1. **Import** a statement with `erply_bank_import` / `erply_bank_import_v2`, or inspect existing unmatched rows. `erply_import_payment` creates a real payment, not a pending-feed row.
2. **List unmatched** with `erply_list_pending_payments`.
3. **Match preview:** `erply_connect_payment_with_documents` with the pending-row fields from step 2 plus `linkedInvoiceInfo: [{ invoiceId, sumPaid }]`. Top-level `invoiceId` / `invoiceNumber` are mapped into that array. Include `date`, `typeCode`, `debit`, `customerId`, `debitAccountId`, `creditAccountId`, `currencyCode`, `amount`, and `reconciled` (a sparse body can **500**). HTTP 200 with `importValidated: true` in the **response body only** is a preview: the pending feed, invoice balances, and `GET /payments` stay unchanged.
4. **`erply_save_all_payment_imports`** can return HTTP 200 with a per-item `errorMessage` (on Demo testbaas: `debit and credit account ei saa olla tühi` even when those ids are set). It does not persist the match. Re-list pending rows and GET the invoice to verify.

##### Unmatched bank-import rows (E52)

The Bank Import UI (`/bankimport`) shows pending feed rows that have no `invoiceId` / `customerId` yet. Those rows are **not** on `GET /payments`. On Demo testbaas (2026-08-14):

- `GET /payments/import` (with or without `dateFrom`/`dateTo`, `reconciled=false`, `accountId`) returns **405** and is absent from swagger.
- `GET /payments/pending_payments` returns the unmatched feed (265 rows; all `invoiceId` 0, `customerId` 0, `importValidated` false). `reconciled=false` is ignored (every row had `reconciled: true`). `status=UNMATCHED` / `PENDING` return **409** (not a `DocumentStatusType`). Date filters accept `YYYY-MM-DD` (coerced to `T00:00:00` / `T23:59:59`) or ISO datetimes; bare `dd.MM.yyyy` still **409**s.
- `GET /payments?getEverything=true` still returns `APIPaymentInfo` payment records, not `APIPaymentImportInfo` import rows.

Use `erply_list_pending_payments` to list unmatched bank-import rows.

`erply_connect_payment_with_documents` reads documents from `linkedInvoiceInfo` on `APIPaymentImportInfo`. Sending only a top-level `invoiceId` yields **409** `The list of documents is empty`. A sparse body (id + documents only) can **500**; include pending-row fields (`date`, `typeCode`, `debit`, `customerId`, `debitAccountId`, `creditAccountId`, `currencyCode`, `amount`, `reconciled`).

##### Example: connect preview (does not persist)

```json
// erply_connect_payment_with_documents
{
  "id": 120066911,
  "paymentId": 0,
  "pendingPaymentId": 12198913,
  "amount": 500,
  "date": "2026-04-07",
  "typeCode": "MONEY_IN_TRANSACTION",
  "debit": "C",
  "customerId": 15534644,
  "debitAccountId": 1307870,
  "creditAccountId": 621746,
  "currencyCode": "CURRENCY_EUR",
  "reconciled": true,
  "linkedInvoiceInfo": [{ "invoiceId": 82579018, "sumPaid": 500 }]
}
```

On 2026-08-19 this still left pending `120066911` unmatched (`paymentId: 0`, `importValidated: false`) and invoice `82579018` with `sumPaid: 0`, `sumLeftToPay: 500`, `payments: null`.

##### `erply_save_all_payment_imports` behavior

Saving import-row metadata with `erply_save_all_payment_imports` can return HTTP 200 with a per-item `errorMessage`. It does **not** create a linked payment or change invoice totals. Callers must re-list pending rows and GET the invoice.

### Attachments

The Erply Books Purchase Inbox is the attachments surface: there is no dedicated
`/inbox` path. Unprocessed supplier files are attachments **without** a `documentId`.

#### CRUD

| Tool | API | Required |
|------|-----|----------|
| `erply_list_attachments` | `GET /attachments/all` | — (unfiltered defaults `getEverything=true`) |
| `erply_get_attachment` | `GET /attachments/all/{attachmentId}` | `attachmentId` |
| `erply_create_attachment` | `POST /attachments` | `fileBase64`, `fileName` |
| `erply_delete_attachment` | `DELETE /attachments/{attachmentId}` | `attachmentId` |

`erply_get_attachment` (and `erply_get_attachment_child`) return JSON when the API
responds with JSON. File downloads that are not JSON come back as UTF-8 text or
`{ encoding: "base64", byteLength, data }`. `erply_get_attachment` always uses
base64 for PDF, image and ZIP bodies (by file signature or a binary
`Content-Type`). An empty body or a complete `NO_CONTENT` response wrapper returns
`{ encoding: "empty", byteLength: 0, message }`. The truncated
`{"statusType":"NO_CONTENT","entity"` body is reported as an error, not as file
content.

Create maps `fileName`/`fileBase64` to API fields `filename`/`base64`. Three POST modes:

1. **Attach to an existing invoice** — pass `documentId`, keep `total` null.
2. **Add to the Purchase Inbox** — omit `documentId`, keep `total` null.
3. **Create an expense document instantly** — set `total` (and optional `netTotal`, `taxRateId`, `contactName`, `expenseType`).

List accepts inbox-style filters: `getNotConnectedInvoices`,
`getOnlyPartnerSupplierDocuments`, `getOnlyLocalSupplierDocuments`,
`getOnlyNotSupplierConnectedDocuments`, `doNotGetInvoice`, `getLast10`,
`getProjectsFromDocuments`, `reportGeneratorInput`.

An unfiltered `erply_list_attachments` call defaults to `getEverything=true`
(pagination `start`/`limit` still get that default). Without that flag the live
API returns `totalCount: 0` even when Purchase Inbox items exist. Passing an
explicit `getEverything` or any narrowing filter opts out of the default.

`documentId` is in swagger but **ignored** on the live API: alone it returns
empty; with `getEverything` it still returns the full inbox. `attachmentId`
works only together with `getEverything`. Inbox flags such as
`getNotConnectedInvoices` also need `getEverything` (flag alone → empty).

Each list item includes **`ocrText`** (`string` or `null`): the raw
pipe-delimited digitization OCR, lifted from `item.alternativeValue9`.
Sibling `alternativeValue`–`8` fields are not OCR (email id, notes, flags).
Use `ocrText` when `erply_parse_attachment` structured fields are wrong;
parser quality is upstream Erply. The nested `item` blob is left intact.

#### Purchase inbox

Typical loop: list unprocessed items (`erply_list_attachments` with no args, or
`getEverything` plus an inbox flag) → digitize → parse → confirm, attach to an
existing document, or convert.

##### Listing the Purchase Inbox (E53)

On Demo testbaas (2026-08-14):

- No args / no `getEverything` → `totalCount: 0`.
- `getEverything: true` → 10 Purchase Inbox items (all `documentId: 0`).
- `documentId` (unknown `83959278` or a real invoice id) alone → `totalCount: 0`.
- `documentId` + `getEverything: true` → still the full inbox (filter ignored).
- `attachmentId` alone → `totalCount: 0`; `attachmentId` + `getEverything: true` → 1 item.
- `getNotConnectedInvoices` alone → `totalCount: 0`; with `getEverything` → 6 items.

`documentStatusTypeCode` on those inbox rows was `STATUS_CONFIRMED` for both
`getEverything` and `getNotConnectedInvoices`+`getEverything`. The field can
still look request-derived on other orgs (customer report).

| Tool | API | Required |
|------|-----|----------|
| `erply_digitize_attachment` | `PUT /attachments/digitize/{itemId}` | `itemId` |
| `erply_parse_attachment` | `GET /attachments/parse/{attachmentId}` | `attachmentId` (optional `includeOcrText`) |
| `erply_confirm_attachment` | `POST /attachments/confirm` | — (`attachmentId` required when `documentId` is set) |
| `erply_attach_inbox_item_to_document` | `POST /attachments/confirm` | `attachmentId`, `documentId` |
| `erply_mark_attachment_opened` | `PUT /attachments/mark_attachment_as_opened/{itemId}` | `itemId` |
| `erply_mark_attachment_not_digitizable` | `PUT /attachments/not_digitizable/{itemId}` | `itemId` |
| `erply_create_purchase_order_from_attachment` | `POST /attachments/add_purchase_order` | — |
| `erply_link_attachment_to_erply_invoice` | `POST /attachments/erply_invoice_only` or `PUT …/{documentId}` | — (base documents, not inbox items) |

`erply_confirm_attachment` sends JSON `APIDocumentConfirmationInfo`.
`documentStatusTypeCode` defaults to `STATUS_CONFIRMED`. The live API returns HTTP 415
for multipart on this path.

##### Raw OCR fallback (E57)

On Demo testbaas (2026-08-14), attachment `5383713` had accurate raw OCR at
`items[].item.alternativeValue9` while `GET /attachments/parse/{id}` returned
wrong invoice number, date, line items, and VAT. `erply_list_attachments`
exposes that string as `ocrText`. `erply_parse_attachment` with
`includeOcrText: true` makes a secondary `GET /attachments/all` lookup
(`attachmentId` + `getEverything`) and merges `ocrText` into the parse
response; lookup failures set `ocrText` to `null`. The OCR string is
pipe-delimited (line items, totals, invoice number, dates, bank details).

##### Attach an existing inbox item to an existing document (E56)

On Demo testbaas (2026-08-14) the working call is `POST /attachments/confirm` with
**only** `attachmentId` (the list field, not `id` / `activityItemId`) + `documentId` +
`documentStatusTypeCode: STATUS_CONFIRMED`. `erply_attach_inbox_item_to_document`
is that recipe. Adding `activityItemId` 409s `"Cannot Find File Information"`
(the customer report). Confirm writes a confirmation log on the inbox item; the
inbox row `documentId` stays `0` and `GET /invoices/{id}` `attachments` may still
be null. `GET /attachments/all/{id}` returns truncated `NO_CONTENT` JSON, so
re-uploading the original inbox file is not possible. To put a **new** file on a
document, use `erply_create_attachment` with `documentId`.

`erply_link_attachment_to_erply_invoice` links **base documents** (waybills / orders)
to an invoice via `baseDocumentIds` or the `documentId` path. It does **not** attach
a Purchase Inbox item to a document.

#### File helpers

| Tool | API | Required |
|------|-----|----------|
| `erply_get_attachment_preview` | `GET /attachments/preview` | — |
| `erply_get_attachment_html_template` | `GET /attachments/html_template` | — |
| `erply_get_attachments_zip` | `GET /attachments/zip_file/{documentId}` | `documentId` |
| `erply_get_summary_invoice` | `GET /attachments/summary_invoice/{attachmentId}` | `attachmentId` |
| `erply_get_attachment_child` | `GET /attachments/{attachmentId}/child` | `attachmentId` |
| `erply_create_attachments_multiple` | `POST /attachments/multiple` | `files` |
| `erply_create_attachment_simple` | `POST /attachments/simple` | `fileBase64`, `fileName` |
| `erply_delete_attachment_via_post` | `POST /attachments/delete` | `id` |
| `erply_delete_activity_attachment` | `DELETE /attachments/all/{activityItemAttachmentId}` | `activityItemAttachmentId` |

Preview returns `{ contentType: "text/html", body }`. The client sends `Accept: text/html`
for this call; `Accept: application/json` yields HTTP 406.

#### Digi queue

| Tool | API | Required |
|------|-----|----------|
| `erply_get_digi_attachment` | `GET /attachments/digi/{attachmentId}` | `attachmentId` |
| `erply_create_digi_base64` | `POST /attachments/digi/base64` | `fileBase64`, `fileName` |
| `erply_create_digi_form` | `POST /attachments/digi/form` | `fileBase64`, `fileName` |
| `erply_get_digi_country_from_parser` | `POST /attachments/digi/country_from_parser` | — |

#### KYC

| Tool | API | Required |
|------|-----|----------|
| `erply_submit_kyc` | `POST /attachments/kyc` | `fileBase64`, `fileName` |
| `erply_submit_kyc_json` | `POST /attachments/kyc/json` | `fileBase64`, `fileName` |

### Articles and projects

| Tool | API | Required |
|------|-----|----------|
| `erply_list_articles` | `GET /articles` | — |
| `erply_create_article` | `POST /articles` | `name` |
| `erply_update_article` | `PUT /articles/{articleId}` | `articleId` |
| `erply_delete_article` | `DELETE /articles/{articleId}` | `articleId` |
| `erply_list_projects` | `GET /projects` | — |
| `erply_create_project` | `POST /projects` | `name` |
| `erply_update_project` | `PUT /projects/{projectId}` | `projectId` |
| `erply_delete_project` | `DELETE /projects/{projectId}` | `projectId` |
| `erply_delete_project_via_post` | `POST /projects/delete` | `id` |
| `erply_list_project_groups` | `GET /projects/groups` | — |
| `erply_create_project_group` | `POST /projects/groups` | `name` |
| `erply_update_project_group` | `PUT /projects/groups/{projectId}` | `projectId` |
| `erply_delete_project_group` | `DELETE /projects/groups/{projectId}` | `projectId` |

Project create/update use body field `affirmed` (list filter remains `isAffirmed`). `/projects/groups` is not shipped yet.

### Attributes (custom fields)

| Tool | API | Required |
|------|-----|----------|
| `erply_list_attributes` | `GET /attributes` | — |
| `erply_create_attribute` | `POST /attributes` | — |
| `erply_update_attribute` | `PUT /attributes/{activityItemId}` | `activityItemId` |
| `erply_delete_attribute` | `DELETE /attributes/{activityItemId}` | `activityItemId` |
| `erply_list_attributes_v2` | `GET /attributes/v2` | — |
| `erply_create_attribute_v2` | `POST /attributes/v2` | — |
| `erply_update_attribute_v2` | `PUT /attributes/v2/{activityItemId}` | `activityItemId` |
| `erply_get_attribute_asset_tracker_info` | `GET /attributes/asset_tracker_info` | — |
| `erply_create_attribute_car_in` | `POST /attributes/car_in` | — |
| `erply_create_attributes_for_all_organisations` | `POST /attributes/items_for_all_organisation` | — |
| `erply_delete_attribute_for_all_organisations` | `DELETE /attributes/items_for_all_organisation/{name}` | `name` |

List and asset-tracker tools return the raw API body (the list envelope is unverified).
Creates send `id: 0`. `erply_create_attribute_car_in` sends licence-plate, weight, and
related ids as query parameters and `APIAttachmentInfo` fields as the JSON body.
`erply_delete_attribute_for_all_organisations` URL-encodes `name` in the path.

### Ledger and transactions

| Tool | API | Required |
|------|-----|----------|
| `erply_list_account_entries` | `GET /account_entries` | `dateFrom`, `dateTo` |
| `erply_list_transaction_entries` | `GET /transaction_entries` | `dateFrom`, `dateTo` |
| `erply_get_transaction_entry` | `GET /transaction_entries/{id}` | `transactionEntryId` |
| `erply_create_transaction_entry` | `POST /transaction_entries` | `opDate`, `typeCode`, `accountEntries` |
| `erply_update_transaction_entry` | `PUT /transaction_entries/{transactionEntryId}` | `transactionEntryId` |
| `erply_delete_transaction_entry` | `DELETE /transaction_entries/{transactionEntryId}` | `transactionEntryId` |

Journal creates typically use `typeCode` `DIRECT_TRANSACTION` and balanced `accountEntries` rows (`accountId` plus `debitSum` / `creditSum`). Plans without **MODULE_TRANSACTIONS** return HTTP 409.

`erply_list_account_entries` accepts optional `changedSince` (integer incremental-sync cursor). `erply_list_transaction_entries` accepts optional `transactionDateFrom` / `transactionDateTo`, `transactionIds` (comma-separated), `sort`, and `lang`.

### Reports

| Tool | API | Required |
|------|-----|----------|
| `erply_balance_sheet` | `GET /reports/balance_sheet` | `dateFrom`, `dateTo` |
| `erply_income_sheet` | `GET /reports/income_sheet` | `dateFrom`, `dateTo` |
| `erply_aged_receivables` | `GET /reports/aged` | `dateFrom`, `dateTo` |
| `erply_general_ledger` | `GET /reports/general_ledger` | `dateFrom`, `dateTo` |
| `erply_daybook` | `GET /reports/daybook` | `dateFrom`, `dateTo` |
| `erply_trial_balance` | `GET /reports/trial_balance` | `dateFrom`, `dateTo` |
| `erply_vat_ee` | `GET /reports/tax/ee/vat` | `dateFrom`, `dateTo` |
| `erply_contact_balance` | `GET /reports/contact_balance` | `dateFrom`, `dateTo` |
| `erply_fixed_assets` | `GET /reports/fixed_assets` | `dateFrom`, `dateTo` |

`erply_balance_sheet` and `erply_income_sheet` accept comparative periods (`comparativeDateFrom` / `comparativeDateTo`), `budgetName`, `cashFlowReport`, `currencyCode`, `lang`, `layout`, `addSummaries`, and `isCsv`. When `isCsv` is true the tool reads the raw body so a CSV response is not JSON-parsed. `erply_aged_receivables` and `erply_contact_balance` accept `changedSinceSeconds`. `erply_contact_balance` also accepts period-comparison flags (`addBalanceAtEndOfLastPeriod`, `addPaymentsThisPeriodForLastPeriod`, `addLastPeriodInvoicesBalanceAtEndOfLastPeriod`, `addInvoicesFromLastPeriod`, `addLastPeriodPayments`, `addThisPeriodPayments`, `addLastPeriodPaymentsForLastPeriodInvoices`).

### Custom reports (report generator)

Erply Books custom reports use `POST /report_generator` with a JSON query (tables, parameters, output). Discover columns first via `erply_list_custom_report_columns`. File endpoints may return CSV/XML as UTF-8 or XLSX as base64 (`encoding: "base64"`). Production/planner/AI generator routes are not included (E35).

| Tool | API | Required |
|------|-----|----------|
| `erply_run_custom_report` | `POST /report_generator` | — |
| `erply_run_custom_report_csv` | `POST /report_generator/csv` | — |
| `erply_run_custom_report_xlsx` | `POST /report_generator/xlsx` | — |
| `erply_run_custom_report_excel` | `POST /report_generator/custom_excel` | — |
| `erply_send_custom_report_email` | `POST /report_generator/email` | — |
| `erply_send_custom_report` | `POST /report_generator/send_report` | — |
| `erply_run_custom_reports_multiple` | `POST /report_generator/multiple` | `items` |
| `erply_run_custom_report_file` | `POST /report_generator/file` | — |
| `erply_run_custom_report_file_json` | `POST /report_generator/file/{type}/json_format` | `type` |
| `erply_list_custom_report_columns` | `GET /report_generator/columns` | — |
| `erply_contact_invoice_result_report` | `GET /report_generator/contact_invoice_result_report` | — |
| `erply_list_user_defined_reports` | `GET /report_generator/user_defined` | — |
| `erply_get_custom_report_xml` | `GET /report_generator/xml` | — |
| `erply_get_custom_report_file` | `GET /report_generator/file/{type}` | `type` |
| `erply_edit_custom_report_callback` | `POST /report_generator/edit` | — |
| `erply_update_custom_report_values` | `POST /report_generator/update_values` | — |

### Settings / dictionaries

| Tool | API | Required |
|------|-----|----------|
| `erply_get_dictionary` | `GET /settings/dictionaries/{dictionaryCode}` | `dictionaryCode` |
| `erply_add_attributes_to_erply_invoices` | `GET /settings/add_attributes_to_erply_invoices` | — |
| `erply_list_all_subscription_invoices` | `GET /settings/all_subscription_invoices` | — |
| `erply_list_api_whitelist` | `GET /settings/api_whitelist` | — |
| `erply_list_api_whitelist_v2` | `GET /settings/api_whitelistV2` | — |
| `erply_approve_sending_reminders` | `GET /settings/approve_sending_reminders` | — |
| `erply_list_auth_permissions` | `GET /settings/auth_permissions` | — |
| `erply_list_auth_permission_users` | `GET /settings/auth_permissions/users` | — |
| `erply_list_countries` | `GET /settings/countries` | — |
| `erply_get_currency_rates` | `GET /settings/currency_rates` | — |
| `erply_list_default_priceplans` | `GET /settings/default_priceplans` | — |
| `erply_list_ee_partner_codes` | `GET /settings/ee/get_partner_code` | — |
| `erply_list_valid_payer_organisations` | `GET /settings/find_valid_payer_organisations` | — |
| `erply_get_payer_organisation_documents` | `GET /settings/get_payer_organisation_documents` | — |
| `erply_get_my_user_info` | `GET /settings/me` | — |
| `erply_get_parameters` | `GET /settings/parameters` | — |
| `erply_get_parameters_encrypted` | `GET /settings/parameters_encrypted` | — |
| `erply_list_system_articles` | `GET /settings/system_article` | — |
| `erply_get_translations` | `GET /settings/translations` | — |
| `erply_list_unpaid_subscription_invoices` | `GET /settings/unpaid_subscription_invoices` | — |

`erply_add_attributes_to_erply_invoices` and `erply_approve_sending_reminders` are GET operations in the OpenAPI spec, but their paths and operationIds suggest they may have side effects (adding invoice attributes or sending reminders). `erply_get_goerp_token` and `erply_get_parameters_encrypted` may return secrets; treat the responses as credentials. New organisation and settings tools return the API body as-is (they do not unwrap a list envelope).

`dictionaryCode` is one of: `ACCOUNT_TYPE`, `TRANSACTION_TYPE`, `INCOME_TYPE`,
`BALANCE_TYPE`, `ACCOUNT_FEATURE_TYPE`, `DOCUMENT_TYPE`, `ENTITY_TYPE`, `ARTICLE_TYPE`,
`UNIT`, `PAYMENT_TYPE`, `ARTICLE_ROW_TYPE`, `CURRENCY`, `CASH_FLOW_TYPE`,
`ARTICLE_FEATURE_TYPE`, `TAX_RATE_TYPE`, `DOCUMENT_STATUS_TYPE`, `LANGUAGE`. Optional
`languageCode` (e.g. `LANGUAGE_ET`) localizes names. See the
[API Dictionary](https://www.erplybooks.com/api-dictionary/) for value lists.

**Coverage vs the full Erply Books API:** see [docs/api-coverage.md](docs/api-coverage.md)
for the full endpoint matrix (356 spec operations: covered / gap-issue / skipped)
and [docs/spec-conformance.md](docs/spec-conformance.md) for the verification of
implemented tools against the OpenAPI spec and prose docs. Uncovered endpoints are
tracked as GitLab issues E29–E46 in the
[Erply Books milestone](https://gitlab.com/werkstatt.ee/e-financials-mcp/-/milestone/12);
GoERP `*/get_single` aliases are intentionally skipped.

## Upstream API documentation

| Resource | URL |
|----------|-----|
| API overview | https://www.erplybooks.com/api/ |
| Swagger UI | https://www.erplybooks.com/api-documentation |
| OpenAPI JSON | https://www.erplybooks.com/wp-content/uploads/2026/06/openapi.json |
| API Dictionary | https://www.erplybooks.com/api-dictionary/ |

## Testing

| Command | What it does |
|---------|--------------|
| `npm test` | Unit tests (Vitest; excludes `*.integration.test.ts`) |
| `npm run test:coverage` | Unit tests with **100%** coverage thresholds on `src/` |
| `npm run test:integration` | Live API tests (requires `.env` token; **not** run in CI) |
| `npm run lint` | Biome check |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm audit --audit-level=high` | Dependency audit (also run in CI) |

### Integration tests

Gated on `ERPLY_BOOKS_API_TOKEN` via `describe.skipIf`:

- [`src/client.integration.test.ts`](src/client.integration.test.ts) — live GETs
- [`src/tools/tools.integration.test.ts`](src/tools/tools.integration.test.ts) — tool handlers

Config: [`vitest.integration.config.ts`](vitest.integration.config.ts) (45s timeout).

On restricted sandbox plans, many endpoints return **409** (`MODULE_*`) or reports
return **500**. Live tests accept success **or** a structured `ErplyBooksApiError`
with those statuses so CI-like local runs stay green without a full price plan.

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| Startup error about missing token | Set `ERPLY_BOOKS_API_TOKEN` in `.env` or MCP `env` |
| 401 / 403 from API | Wrong/revoked token, or **IP not allowlisted** |
| 409 with HTML mentioning `MODULE_*` | Org price plan lacks that module (not a client bug) |
| Report tools return 500 | Seen on some sandbox orgs; retry later or use another org |
| MCP client “broken JSON” / parse errors | Do not log to **stdout**; use `LOG_LEVEL` / stderr only |
| Empty invoice list | Must pass a valid `documentType` (e.g. `DOCUMENT_POS_SELL`) |

## Package consumption

This package is published as **`@werkstatt/erply-books-mcp`** with subpath exports
(`./client`, `./auth`, `./server-setup`, `./tools/*`, etc.) for embedding as a
git submodule / npm workspace (hosted SaaS wiring is a separate milestone).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
