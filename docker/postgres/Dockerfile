# Postgres with the RDKit cartridge from conda-forge (ADR 0001).
# RDKIT_VERSION must match services/chem/pyproject.toml. conda-forge builds the cartridge against Postgres 18.
FROM mambaorg/micromamba:2.10.0-ubuntu24.04

ARG RDKIT_VERSION=2026.09.3
ARG POSTGRES_VERSION=18

RUN micromamba install -y -n base -c conda-forge \
        "postgresql=${POSTGRES_VERSION}" "rdkit-postgresql=${RDKIT_VERSION}" \
    && micromamba clean --all --yes

USER root
RUN mkdir -p /var/lib/postgresql/data /var/run/postgresql \
    && chown -R "$MAMBA_USER:$MAMBA_USER" /var/lib/postgresql /var/run/postgresql
COPY --chmod=755 start-postgres.sh /usr/local/bin/start-postgres.sh
USER $MAMBA_USER

ENV PGDATA=/var/lib/postgresql/data
EXPOSE 5432
ENTRYPOINT ["/usr/local/bin/_entrypoint.sh", "/usr/local/bin/start-postgres.sh"]
