# 0012: Moving batches and merging compounds

- Status: proposed
- Date: 2026-12-22

## Context

Uncertain matches are decided by the user, with no default (ADRs 0002, 0004, 0005). A wrong decision leaves a batch
under the wrong compound, or a duplicate compound. Evidence can also arrive later: an X-ray shows that separation peak
`peak:17:1` is a known (R) compound. Batch IDs embed the compound number and are never reused or changed (ADR 0006),
and identity keys are never changed or deleted (ADR 0002), so neither a batch nor a key can simply be re-pointed.

## Decision

**Moving a batch:** an admin moves a batch to another compound in one action, with a reason. In one transaction it:

1. finds or creates the salt form of the target compound with the same components and ratios (ADR 0003);
2. creates a new batch under the target, numbered from the target's counter (ADR 0006), copying the old batch's
   metadata, submitted structure, flags, `rules_version`, batch stoichiometry, batch formula weight and formula-weight
   snapshot, and linking to the old batch (`moved_from`, with the reason). The old batch keeps its
   `near_match_decision`; the new batch has none, because the move, not a match, put it there;
3. marks the old batch `superseded`, reason `moved`, with a link to the new one (ADR 0005);
4. reassigns each of the old batch's containers with a `batch_reassigned` event (ADR 0008).

- The target can be any live compound. Its structure is shown beside the batch's submitted structure before the move.
  When the source compound's identity key differs from the target's, the new batch is flagged
  `structure_differs_from_compound` (ADR 0002).
- A move is refused with `peak_conflict` when the batch came from separation S, peak n, and the target already has a
  batch from S with another peak (ADR 0004).
- A new salt form needs its formula weight from the chem service (ADR 0003). That call is made before the
  transaction; the batch's own formula-weight snapshot is copied, not recomputed.
- A superseded batch can't be moved; the batch it was replaced by can.
- The old batch ID keeps resolving and points to the new batch.
- The move takes the matching lock (ADR 0002) of both compounds, in a fixed order.
- Container events from a move are undone only by another move, never by a `corrected` event (ADR 0008).

**Merging compounds:** an admin merges a source compound into a live target compound, with a reason. Every live batch
of the source is moved as above, then the source is marked `merged` with a link to the target (`merged_into`). It keeps
its identity keys, escape value and separation peak, because keys are never deleted. If any batch can't be moved
(`peak_conflict`), the whole merge is refused.

- Merging is allowed for any reason the admin judges to be the same substance: a duplicate made at an uncertain match
  (2-hydroxypyridine and 2-pyridone), or configuration established later (`peak:17:1` shown by X-ray to be the (R)
  compound).
- Merged compounds are hidden from lists and search by default, and shown with a filter. Their page says "merged into
  FLM-x" and links to it.
- If a merge target is later merged itself, its links are followed to the live compound at the end.
- An admin can reopen a merged compound. It becomes live again with no batches; batches are moved back one at a time.

**Matching against a merged compound:** a merged compound is never itself a match or a candidate. Wherever matching
would return it (a certain match, a candidate or a sibling), the live compound at the end of its links is shown
instead, as an **uncertain** candidate labelled "merged from FLM-y". Nothing is redirected automatically.

- Choosing that candidate adds the batch to the live compound, flagged `structure_differs_from_compound` when the
  submission's identity key differs from the compound's. The decision is stored as `near_match_decision`, as for any
  uncertain match.
- When the merged compound holds the submission's exact identity key, "register a new compound" is not offered,
  because the key is taken. The user can go back and ask an admin to reopen the merged compound.
- In bulk, such a row is `needs decision` (ADR 0007). A `target_compound` that names a merged compound is invalid,
  `compound_merged`, and the reason names the live compound.
- The `peak_conflict` check (ADR 0004) counts batches that came from a merged peak compound.

**Recording:** every move, merge and reopen records who, when and the reason, in the history of the batches and
compounds involved.

## Alternatives considered

- **Keep the batch ID and change its compound**: labels stay valid, but the ID no longer names its compound (ADR
  0006).
- **Manual supersede only** (register the correct batch, then supersede the old one): two steps, and the containers
  are easy to forget.
- **Merged compounds redirect matches**: no prompt, but a wrong merge would silently pull later submissions onto the
  wrong compound, the risk ADR 0004 rejected for stereo.
- **No merge in v1**: an emptied duplicate stays live and keeps matching new submissions.
- **Chemists move their own batches**: faster repairs, but no second person checks a wrong-decision repair.

## Consequences

- A chemist registered 2-pyridone as FLM-000789, beside 2-hydroxypyridine FLM-000123. An admin merges FLM-000789 into
  FLM-000123: batch FLM-000789-001 is superseded by FLM-000123-004, flagged `structure_differs_from_compound`, and its
  two containers get `batch_reassigned` events. A later 2-pyridone submission exactly matches FLM-000789's key, so the
  chemist is shown FLM-000123 ("merged from FLM-000789") and chooses it or goes back; there is no "new compound"
  option.
- An X-ray shows `peak:17:1` (FLM-000500) is the (R) compound FLM-000321. The admin merges FLM-000500 into FLM-000321;
  its batches keep their separation and peak metadata. A later batch from peak 1 of separation 17 is shown FLM-000321
  as an uncertain candidate. A batch from peak 2 of separation 17 is refused there with `peak_conflict`.
- Batch FLM-000123-002 of the free base is moved to FLM-000456, which has no free-base salt form yet: the salt form is
  created, and the new batch is FLM-000456-001. Scanning a label printed with FLM-000123-002 shows the superseded batch
  and a link to FLM-000456-001.
- A bulk row naming `target_compound` FLM-000789 after the merge is invalid, `compound_merged`, "merged into
  FLM-000123".
