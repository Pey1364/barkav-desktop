# FD-22: Phone project review exchange, version 1

The phone reads this contract and sends decisions. The desktop publisher and consumer are future work. Every file below is a FIELD_ENVELOPE_V1 sealed JSON object. The passphrase is never stored in these files. Paths identify nested Drive folders.

`review/<project_code>/pending.json` contains `{version: 1, items: [...]}`. Each item has `id`, `date`, `tx_type`, `text`, `status`, and `attachment_names` (an array of strings); `amount`, `sub_type`, `phase_id`, `phase_name`, `subphase_id`, and `subphase_name` may be absent. Project codes are eight Latin digits. The publisher replaces the current list; a missing file is an empty list, while network and authentication errors are reported as offline or unavailable.

The phone publishes a separate file `review/<project_code>/decisions/<client_id>.json`, where `client_id` is a new UUID for each decision. Its sealed payload is `{item_id, decision, entry, decided_at}`. `decision` is `approve` or `reject`; `entry` has the fields described in FIELD_ENVELOPE_V2, including required `tx_type` and nonblank `receipt_text`. `decided_at` is ISO 8601. Publishing a decision does not itself create a financial transaction. Conflict handling and desktop consumption remain a later desktop task.

The optional `entry.amount` is a string copied from the pending item and editable by the reviewer. Consumers may ignore this additive field. It does not create a transaction.

The optional `entry.date` retains the pending item date and is editable on the phone. Its calendar is the one supplied by the publisher; consumers may ignore this additive field.

The optional `wizard_fields` object on a pending item or decision `entry` carries string answers keyed by the Persian desktop field label. It is additive and may be ignored by older consumers; desktop interpretation is not yet verified.
