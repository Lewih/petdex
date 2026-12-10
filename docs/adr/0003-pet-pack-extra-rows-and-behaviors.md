---
status: proposed
date: 2026-12-10
---

# Pet Pack: optional named extra rows, `behaviors` and `facing`

Proposal from crafter-station/petdex#850. Draft for discussion; nothing here changes submission review.

## Context

A pack can only describe the nine canonical states (ADR 0002). Pets with more art (moods, idle variants, a nap, reactions to being clicked or dragged) have no standard way to say so, so each client invents its own keys and the same pet behaves differently from client to client. #557 (feed / pet / play) hits the same limit. [Capy Plus](https://github.com/Lewih/hermes-capy-plus) (34 rows) and the Hermes Agent pet format (NousResearch/hermes-agent#155675) are a working implementation of the idea.

## Decision

Three optional additions to the v3 manifest. A pack without them is unchanged, and a client that does not know them ignores them.

- `atlas.rows`: a record of named extra rows (`{ row, frames, frameDurationMs? }`), beyond the nine canonical states. Names are kebab-case and may not reuse a canonical state name. The canonical states keep their positions, so v1/v2 clients still render the pet. Rows obey the same grid bounds as `atlas.states`, and no two names (states or extra rows) may share one grid row.
- `behaviors`: maps a canonical state or an interaction to one row (`row`) or a rotation (`rows`, each held `holdSeconds`, 1..3600). Keys: the nine canonical states plus `poke`, `held`, `fall`, `land`, `sleep` (`afterSeconds` 10..86400, opt-in nap) and `wake`. A behavior may exist for a canonical state the pack does not declare in `atlas.states` (it only changes what that state shows), but every row it names must be declared, either as a canonical state in `atlas.states` or in `atlas.rows`. `afterSeconds` is rejected on any key but `sleep`. Unknown behavior keys are stripped, not rejected. Interaction keys are hints: a client without pointer handling ignores them.
- `facing`: `left` (default) or `right`, which way the art looks, so a client can mirror it for the other direction.

## Considered options

- **Per-client dialects** (status quo): rejected, the reason for this ADR.
- **Only add more canonical states** (a v4 grid): rejected, it forces every pet to carry rows it does not use and breaks the fixed 8x9 / 8x11 sheets.
- **Named rows + `behaviors` (chosen)**: additive, validated at the schema boundary.

## Consequences

- `parsePetPackV3` validates the new fields; strictness (undeclared rows, bad ranges are errors) applies at authoring and ingestion time. Clients are encouraged to be lenient at runtime: drop a bad entry with a warning, never fail to show the pet.
- Submission review still accepts exactly 8x9 and 8x11 sheets (`src/lib/submissions-validation.ts`). Whether taller sheets, such as 34 rows, may be submitted is a separate decision for the maintainers; this ADR does not change it.
- Size limits: sheets are capped at 40 rows and 16.7 M pixels (`SPRITE_MAX_ROWS`, `SPRITE_MAX_PIXELS` in `src/lib/sprite-atlas.ts`), enforced by validation, policy review and this schema. The native desktop app decodes at most 1536x8320 (12.8 M pixels), so a scaled sheet above that passes the web but is refused there, as before.
- Hermes' flat `stateRows` + state names (`run`, `wave`, `jump`) map onto `atlas.rows` + canonical names.
