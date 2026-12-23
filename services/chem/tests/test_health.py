from fastapi.testclient import TestClient

from flimsy_chem.main import app

# Must match the cartridge pin in docker/postgres/Dockerfile.
PINNED_RDKIT = "2026.09.3"


def test_health_reports_ok_and_rdkit_version() -> None:
    response = TestClient(app).get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "rdkit_version": PINNED_RDKIT}
