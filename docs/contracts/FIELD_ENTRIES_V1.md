<!-- FD-28: Desktop entries feed contract. -->
# Field entries v1

Drive path: `meta/entries/<project_id>.json`, where `project_id` is the eight-digit project code. The file is sealed using the same envelope and field passphrase as `meta/projects.json`. A local JSON import uses the same sealed file.

The decrypted UTF-8 JSON is `{ "version": 1, "project_id": "<code>", "project_name": "...", "exported_at": "<ISO UTC>", "rows": [...] }`. Each row contains `id` (desktop entry ID), integer `row_number`, `status` (`approved`, `review`, `rejected`, or `hidden`), desktop `status_color`, Shamsi `date` (`yyyy/mm/dd`), `tx_type`, `sub_type`, `amount` (Rial digits as text), `description`, `phase`, `subphase`, `party`, `source`, and `fields` (visible column labels mapped to text). Readers ignore unknown keys. Merge by ID within a project; incoming rows replace matching rows. No financial transaction is created by reading this feed.

Phone use: «ثبت دیتا» merges these rows by `id` with the phone's own rows (documents registered from Home and existing daily reports, shown as review rows). The phone keeps the desktop rows only for the current session and shows the last load time.
