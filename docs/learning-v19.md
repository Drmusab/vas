# VAS Analyze — Learning V19 (`LRN-V19`)

**Module:** `Workspace → Analyze → Learning` (`/analyze/learning`)  
**Architectural Identity:** Frontend-Only Evidence-Governed Adaptive Creative Knowledge & Continuous Improvement Workbench  
**Parent Module:** VAS Analyze V14 (`AN-V14`)  
**Upstream Integrations:** Content & Retention V15 (`CR-V15`), Opportunities V16 (`OPP-V16`), Audience V17 (`AUD-V17`), Experiments V18 (`EXP-V18`), AI System, Skills Map  
**Deferred Production Persistence & Cryptographic Isolation Gate:** `LRN-DATA-00`

---

## 1. Architectural Ownership & Anti-Contamination Design

Learning V19 upgrades `/analyze/learning` in place into VAS's **governed experiential knowledge layer** across 5 contextual workbench modes (`Registry Mode`, `Graph Mode`, `Evolution Mode`, `Playbook Mode`, `Impact Mode`) without duplicate top-level navigation tabs or competing Learning Record repositories:

- **Canonical Ownership:** Atomic `LearningIdentityRecord` & immutable `LearningRevision` lineage, `LearningCandidate` Inbox & 9-dimension `PromotionGateEvaluation`, `LearningEvidenceRef` shared-origin tracking, 9-step ordered `LearningApplicabilityEnvelope` evaluation, `LearningContradiction` & resolution receipts, version-pinned `CreativePlaybookRevision` guidance, advisory `KnowledgeContextPacket` snapshots, version-scoped `KnowledgeSharingGrant` transfers, and consistent-cohort `LearningApplication` tracking.
- **Anti-Contamination Guarantees:**
  1. **Zero AI Self-Approval or Empirical Proof:** Simulated AI suggestions (`LC-046`, `LEV-014-AI-SUM`) never count as empirical evidence and can never self-promote.
  2. **Shared Evidence Origin Deduplication (`Fixture K`):** Downstream retrospectives and AI summaries citing `EXP-VSA-01` collapse to **1** independent study origin rather than inflating study counts.
  3. **Zero Opaque Confidence / Health Percentages:** Replaces arbitrary `86%` confidence bars and `Learning System: Healthy` badges with 9 independent qualitative health dimensions and 7 derived Maintenance Debt counters.
  4. **Advisory Authority Only:** `KnowledgeContextPacket` snapshots strictly carry `authority: 'advisory'` and `executionAuthorized: false` — never rewriting system prompts, `SKILL.md` files, or agent weights.

---

## 2. Verification Commands

```powershell
npm run format:check
npm run check
npm run lint
npm test
npm run build
$env:VAS_BROWSER_MODE='preview'; npm run test:learning:browser
npm run test:routes
```
