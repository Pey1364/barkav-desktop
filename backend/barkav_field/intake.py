"""FD-05: reads new field entries from a remote inbox and stores them.

The module depends only on the `RemoteInbox` protocol. A Google Drive adapter (FD-06)
implements that protocol later. Tests use an in-memory inbox.

For each remote item:
- an item already in `seen_remote` is skipped;
- a wrong passphrase or damaged envelope is reported and NOT marked seen, so it is
  tried again when the passphrase is corrected;
- an unknown `kind` is reported and marked seen, so it does not block the rest.
"""

from __future__ import annotations

import base64
from dataclasses import dataclass, field
from typing import Iterable, Protocol

from . import envelope
from .store import Store


# Optional daily-report fields (FD-13): construction phase, weather and temperature.
DAILY_REPORT_DETAILS = ("phase", "weather", "temperature", "calendar")


@dataclass(frozen=True)
class RemoteItem:
    remote_id: str


class RemoteInbox(Protocol):
    def list_items(self) -> Iterable[RemoteItem]: ...

    def download(self, remote_id: str) -> bytes: ...


@dataclass
class PullReport:
    stored: list[str] = field(default_factory=list)
    skipped_seen: list[str] = field(default_factory=list)
    duplicate: list[str] = field(default_factory=list)
    unknown_kind: list[str] = field(default_factory=list)
    failed: list[tuple[str, str]] = field(default_factory=list)


def _store_payload(store: Store, payload: dict) -> tuple[str, str] | None:
    """Store one decrypted payload. Returns (kind, entry_id), or None for unknown kinds."""
    kind = payload.get("kind")
    if kind == "receipt":
        image = base64.b64decode(str(payload["image_b64"]), validate=True)
        created = store.add_receipt(
            receipt_id=str(payload["id"]),
            caption=str(payload.get("caption", "")),
            received_at=str(payload["received_at"]),
            image_bytes=image,
        )
        # The review item is created with the receipt; a complete classification from the phone puts it under review.
        store.create_review_item(item_id=str(payload["id"]), classification=payload.get("review"))
        return ("receipt", str(payload["id"])) if created else ("receipt-duplicate", str(payload["id"]))
    if kind == "document_edit":
        # A caption or classification changed on the phone. It waits until the document is here.
        item_id = str(payload["id"])
        if not store.document_exists(item_id):
            raise ValueError("document not found yet")
        current = store.get_review_item(item_id)
        review = payload.get("review")
        if current and current["status"] in ("approved", "rejected"):
            review = None  # a decided item keeps its classification; the caption may still change
        store.edit_document(item_id, caption=payload.get("caption"), review=review, queue_for_phone=False)
        return ("document_edit", item_id)
    if kind == "document_delete":
        item_id = str(payload["id"])
        store.delete_document(item_id, queue_for_phone=False)
        return ("document_delete", item_id)
    if kind == "review_status":
        # The desktop's own outcome, published for the phone. Nothing to store on the desktop.
        return ("review_status-duplicate", str(payload["item_id"]))
    if kind == "review_classification":
        # Wizard answers sent from the phone for a quick document. Once the item is decided it is
        # final, so a late classification is ignored (and marked seen) instead of retried forever.
        item_id = str(payload["item_id"])
        current = store.get_review_item(item_id)
        if current is None:
            raise ValueError("review item not found yet")
        if current["status"] in ("approved", "rejected"):
            return ("review_classification-duplicate", item_id)
        review = payload.get("review") or {}
        store.classify(
            item_id,
            title=str(review.get("title", "")),
            transaction_type=str(review.get("transaction_type", "")),
            document_kind=str(review.get("document_kind", "")),
            category=str(review.get("category", "")),
            note=str(review.get("note", "")),
            event_date=str(review.get("event_date", "")),
            amount=str(review.get("amount", "")),
            phase=str(review.get("phase", "")),
        )
        return ("review_classification", item_id)
    if kind == "review_decision":
        # A decision made on the phone. If the item is not yet under review, ReviewError is raised
        # and the file is not marked seen, so the next pull tries it again.
        changed = store.decide(
            str(payload["item_id"]),
            decision=str(payload["decision"]),
            decided_by="phone",
            decided_at=str(payload["decided_at"]),
        )
        return ("review_decision", str(payload["item_id"])) if changed else ("review_decision-duplicate", str(payload["item_id"]))
    if kind == "document":
        if store.is_deleted(str(payload["id"])):
            return ("document-duplicate", str(payload["id"]))
        # Photos in order, plus the description; a quick document has no classification yet.
        images = [base64.b64decode(str(item), validate=True) for item in payload["images_b64"]]
        attachments = [(str(item["name"]), str(item["mime"]), base64.b64decode(str(item["b64"]), validate=True)) for item in payload.get("attachments", [])]
        if sum(map(len, images)) + sum(len(item[2]) for item in attachments) > 15 * 1024 * 1024:
            raise ValueError("document too large")
        if payload.get("source") not in (None, "share", "camera", "gallery", "manual"):
            raise ValueError("invalid source")
        created = store.add_document(
            document_id=str(payload["id"]),
            mode=str(payload["mode"]),
            caption=str(payload.get("caption", "")),
            received_at=str(payload["received_at"]),
            images=images, attachments=attachments,
            project_id=payload.get("project_id"), project_name=payload.get("project_name"),
            source=payload.get("source"), client_id=payload.get("client_id"), created_at=payload.get("created_at"),
        )
        if created:
            store.create_review_item(item_id=str(payload["id"]), classification=payload.get("review"))
        return ("document", str(payload["id"])) if created else ("document-duplicate", str(payload["id"]))
    if kind == "daily_report":
        details = {key: payload[key] for key in DAILY_REPORT_DETAILS if payload.get(key) not in (None, "")}
        created = store.add_daily_report(
            report_id=str(payload["id"]),
            report_date=str(payload["report_date"]),
            body=str(payload["body"]),
            details=details,
        )
        return ("daily_report", str(payload["id"])) if created else ("daily_report-duplicate", str(payload["id"]))
    return None


def pull_once(*, inbox: RemoteInbox, store: Store, passphrase: str) -> PullReport:
    report = PullReport()
    for item in inbox.list_items():
        if store.is_seen(item.remote_id):
            report.skipped_seen.append(item.remote_id)
            continue
        try:
            payload = envelope.open_(inbox.download(item.remote_id), passphrase)
            outcome = _store_payload(store, payload)
        except (envelope.EnvelopeError, KeyError, ValueError, TypeError) as exc:
            report.failed.append((item.remote_id, type(exc).__name__))
            continue

        if outcome is None:
            report.unknown_kind.append(item.remote_id)
            store.mark_seen(remote_id=item.remote_id, kind="unknown", entry_id="")
            continue
        kind, entry_id = outcome
        store.mark_seen(remote_id=item.remote_id, kind=kind.split("-")[0], entry_id=entry_id)
        if kind.endswith("-duplicate"):
            report.duplicate.append(entry_id)
        else:
            report.stored.append(entry_id)
    return report
