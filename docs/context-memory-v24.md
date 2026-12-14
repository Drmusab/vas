# VAS AI System — Context & Memory V24 (`CTM-V24`)

## Architectural Identity

**Context & Memory V24** (`/ai-system/context-memory`) upgrades the sixth destination in the 9-item **AI System** control plane into a canonical, provider-neutral, bitemporal, evidence-linked, human-governed **Context Intelligence Fabric** — strictly client-side with zero live databases, vector engines, embeddings, external memory servers, or autonomous memory writes.

## Core Invariants

1. **Authoritative Source Ownership:** `Production Plan`, `Storyboard`, `Research Vaults`, `Analyze → Learning V19`, `Skills & Tools V22`, `Media Library`, `Script`, and `Series Studio` remain canonical owners. Context & Memory references pinned revisions (`BRIEF-P07-SC04@v7`, `AST-042@r3`, `LIB-RIGHTS-AST042@r2`, `LR-014@v2.1`) and never duplicates domain registries or relocates Templates V7.
2. **Never Silently Substitute Latest Revisions:** Missing pinned revisions return `revision-unavailable` (`CTM-04`); historical `RUN-041` remains bound to `Brief v7` even when `Brief v8` is previewed in a separate immutable `ContextSnapshot` (`CTM-06`).
3. **Eligibility-First Retrieval & Strict Redaction:** Scope isolation, workspace boundaries, resource access, TTLs, and revision checks execute _before_ relevance ranking. Foreign workspace candidates are blocked (`relevanceScore: null`, `candidateRef: null`) and redacted to `"Restricted candidate — excluded by policy."` (`CTM-17`).
4. **Model-Aware Token Map with Separate Output Reserve:** `CTX-042` allocates `5,440 / 8,000` effective input tokens (`68%` utilization, `2,560` remaining) while accounting separately for `2,000` output reserve tokens (`CTM-21`..`CTM-25`).
5. **6-Row Coverage Matrix & 11 Hard Readiness Gates:** Aggregate descriptive coverage (`22 / 24` checks = `91.7%` / `~92%`) never overrides a missing mandatory requirement — missing `Rights evidence` strictly blocks packet readiness until `LIB-RIGHTS-AST042@r2` is attached (`runtimeExecutionAuthorized: false`).
6. **Governed Bitemporal Memory & Scoped Forgetting:** Operational observations require provenance and human review (never auto-saved), circular provenance is blocked (`CTM-13`), multi-agent citation echoes collapse to independent empirical roots (`CTM-14`), generalizable lessons route to `Analyze → Learning V19` (`CTM-15`), scoped removal purges local payloads + Undo/Redo stacks while explicitly listing unverified external targets (`neverClaimsDeletedEverywhere: true`, `CTM-33`–`CTM-34`), and checkpoints with unknown external job outcomes prohibit automatic retry (`CTM-36`).

## Verification Commands

```powershell
$env:NO_COLOR='1'; npm run check
$env:NO_COLOR='1'; npm run lint
$env:NO_COLOR='1'; npm test
$env:NO_COLOR='1'; npm run test:context-memory-v24:browser
$env:NO_COLOR='1'; npm run test:ai-system:browser
```
