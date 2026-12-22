# Open decisions

Settle these before S010. Suggestions are starting points, not decisions. Each becomes an ADR.

1. **Stack.** Next.js, Postgres with the RDKit cartridge, a Python RDKit service, Better Auth?
2. **Compound identity.** Which RDKit standardization steps and which registration-hash layers define "same compound"?
   Are tautomers merged?
3. **Salts and solvates.** *Suggested:* compound (parent) -> salt form -> batch -> container. How is stoichiometry stored?
4. **Stereochemistry.** Are absolute, relative, racemic and unknown separate compounds? How are enhanced stereo groups kept?
5. **Duplicates.** Does a match add a batch automatically, or ask the user first?
6. **Bulk registration.** *Suggested:* upload -> validate -> preview -> commit, with per-row status. Maximum file size?
7. **Identifiers.** Format for compound, batch and container IDs (e.g. FLM-000001). Are gaps allowed?
8. **Inventory.** *Suggested:* append-only event log. Which units, and how are mass and volume handled?
9. **Locations.** Fixed hierarchy (site, room, freezer, shelf, box, well) or a generic tree?
10. **Roles.** *Suggested:* viewer, chemist, inventory manager, admin. Who can correct a registration?
11. **Accounts.** Open sign-up, invite or allowlist? *Suggested:* link Google to a local account only when both emails are verified.
