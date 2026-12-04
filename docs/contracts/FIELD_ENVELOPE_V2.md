# FD-16: Field document payload v2

The encrypted outer envelope remains FIELD_ENVELOPE_V1 (version 1 and its AAD); this is an additive payload revision. Existing v1 envelopes remain readable. A document retains `kind`, `id`, `mode`, `caption`, `received_at`, `images_b64`, and optional `review`. It may include `attachments` (objects with `name`, `mime`, and base64 `b64`), `source` (`share`, `camera`, `gallery`, or `manual`), `project_id`, `project_name`, `client_id` (UUID for deduplication), and ISO 8601 `created_at`. Allowed attachment MIME types are `image/jpeg`, `image/png`, `image/webp`, and `application/pdf`. Documents may have no photos if caption text or an attachment is present. The total decoded attachment and photo size must not exceed 15 MiB. JPEG photos retain phone compression; PDFs are unchanged.

A sealed outer v1 envelope named `projects.json` in Drive folder `meta` contains `{version: 1, projects: [{id, name}], updated_at}`. `updated_at` is ISO 8601. The publisher receives an outbox bound to `meta`; the caller manages the current file.

Each project may additionally contain `phases: [{id, name, subphases: [{id, name}]}]`. IDs and names are non-empty strings. Existing project lists without `phases` remain valid.

For new project selections, `project_id` and the project's `id` in `meta/projects.json` are the same eight-digit 19.2.0 project code, represented as a string of Latin digits (including leading zeroes). The phone accepts Persian digits for manual entry and stores Latin digits. Existing drafts and queued items with `name:` identifiers remain valid and are sent unchanged.

New phone documents may include `entry: {tx_type, phase_id?, phase_name?, subphase_id?, subphase_name?, receipt_text}`. `tx_type` and nonblank `receipt_text` are required for new transaction submissions; phase fields apply to construction cost and notes. Older documents without `entry` remain valid. The outer envelope remains v1. The desktop consumer is a later task.

A `document_edit` payload sent from the phone wizard may also carry the same additive `entry`, `project_id` and `project_name` fields; `caption` then equals `entry.receipt_text`. Existing consumers that ignore these fields keep working.

`entry.sub_type` is an optional desktop wizard transaction subtype; older documents without it remain valid.
