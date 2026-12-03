"""FD-15: publish an encrypted project list to an outbox bound to meta."""
from datetime import datetime, timezone
from typing import Protocol
from . import envelope

class ProjectOutbox(Protocol):
    def upload(self, name: str, content: bytes) -> str: ...

def publish_projects(projects: list[dict[str, str]], outbox: ProjectOutbox, passphrase: str) -> str:
    payload = {"version": 1, "projects": [{"id": p["id"], "name": p["name"]} for p in projects], "updated_at": datetime.now(timezone.utc).isoformat()}
    return outbox.upload("projects.json", envelope.seal(payload, passphrase))
