FROM python:3.12-slim

RUN pip install --no-cache-dir "uv==0.13.15" \
    && apt-get update \
    && apt-get install -y --no-install-recommends libxrender1 libexpat1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY src ./src
RUN uv sync --frozen --no-dev

RUN useradd --system --uid 10001 chem
USER chem

EXPOSE 8000
CMD ["/app/.venv/bin/uvicorn", "flimsy_chem.main:app", "--host", "0.0.0.0", "--port", "8000"]
