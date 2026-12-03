"""FD-15: sealed project list publication."""
from barkav_field import envelope
from barkav_field.projects import publish_projects

def test_publish_projects():
    class Outbox:
        def upload(self, name, content):
            self.name, self.content = name, content
            return "remote-id"
    outbox = Outbox()
    assert publish_projects([{"id": "p1", "name": "Project"}], outbox, "test-pass") == "remote-id"
    assert outbox.name == "projects.json"
    data = envelope.open_(outbox.content, "test-pass")
    assert data["version"] == 1 and data["projects"] == [{"id": "p1", "name": "Project"}]
    assert data["updated_at"]
