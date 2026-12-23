"""Flimsy chem service. Called only by the web server, over the internal network (ADR 0001)."""

from fastapi import FastAPI
from rdkit import rdBase

app = FastAPI(title="Flimsy chem service")


@app.get("/health")
def health() -> dict[str, str]:
    """Liveness and the RDKit version in use. Infrastructure only: no structure data."""
    return {"status": "ok", "rdkit_version": rdBase.rdkitVersion}
