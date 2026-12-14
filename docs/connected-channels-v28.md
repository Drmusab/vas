# VAS Channels — Connected Channels V28 (`CHC-V28`)

## Account Topology, Platform Capability Intelligence & Connection Reliability Fabric

**Route:** `/channels/connected-channels` (inside canonical 7-view `Workspace → Channels` expandable Sidebar group — zero duplicate global top navigation bars)  
**Parent Module:** `Channels V27` (`CHN-V27`)  
**Implementation Boundary:** Strictly Frontend-Only (Svelte 5 + SvelteKit + TypeScript Strict + Tailwind CSS + existing VAS Design System; zero live OAuth, zero credential/secret storage, zero external API calls, zero Python or LLM execution).

---

## 1. Repository Audit & Reuse Summary

- **Reused Canonical Channels V27 Infrastructure:** `src/lib/channels/{domain,engine,fixtures,navigation,workspace.svelte,workspace.css}`, `src/routes/channels/{+page.ts,[view]/+page.ts,[view]/+page.svelte}`, and `src/lib/components/channels/ChannelsShell.svelte`.
- **Reused Canonical Skills Map Catalog (`2026-09-07`):** `src/lib/ai-system/registry.generated.ts` (`caption-generator-skill`, `short-form-repurposing-manifest` referencing `platform-formatter.py`, `posting-scheduler.py`, `cross-link-generator.py`, `channel-goal-scorecard-skill`, `scene-prompt-packager-skill`, `video-editor-handoff-skill`, and `adapter_capability_checker.py`) as inert read-only architectural bridges.
- **One Unified Channel Registry:** `V28ChannelDestination` reconciles 1:1 with `Channels V27` destination IDs (`CHN-YT-MAIN` ↔ `CH-001`, `CHN-YT-SHORTS` ↔ `CH-001B`, `CHN-IG-REELS` ↔ `CH-002`, `CHN-FB-VIDEO` ↔ `CH-003`, `CHN-TT-MAIN` ↔ `CH-004`, `CHN-X-MAIN` ↔ `CH-005`, `CHN-LI-MAIN` ↔ `CH-006`, `CHN-SUB-NEWS` ↔ `CH-007`) plus extended targets (`CH-008` Medium expired, `CH-009` Twitch unassigned, and `CH-MED-01` isolated in `ws-medical-media`).

---

## 2. Architecture Decisions & Anti-Patterns Prevented

1. **No Duplicate Top Navigation Bar:** Global navigation between the 7 `Channels` destinations lives exclusively in the left Sidebar; `/channels/connected-channels` uses 8 in-place contextual workbench modes (`topology`, `registry`, `capability`, `permission`, `health`, `drift`, `impact`, `wizard`).
2. **No Universal Cross-Platform Shared Grant Fallacy:** `AuthorizationGrantRef` is strictly platform-family-specific (`GRT-META-SUITE-01` spans compatible Meta destinations `CH-002` Instagram and `CH-003` Facebook, never Google + X + TikTok).
3. **Immutable Namespace-Scoped Identity vs. Mutable Handles:** `compareExternalIdentifiers`, `detectDuplicateDestination` (`autoMergePermitted: false`), and `validateIdentityReplacement` enforce namespace-scoped external IDs (`youtube:channel_id:UC9K4vE2m8zQ7aT1pHf6nDg`), blocking silent wrong-account replacement (`UC999WRONGACCOUNTID0001` in Scenario C) and retaining `unverified` identity status when `externalDestinationId` is `null` (Scenario D).
4. **Route-Coherent 10-Layer Permission Intersection:** `resolveEffectivePermission` rejects incoherent cross-route grant mixing (`routeCoherent: false`) and keeps `destinationEligibility` (Layers 1–9) strictly separate from Layer 10 `actionAuthorization` (fingerprint-bound release authorization owned by `Publishing` / `Governance`).
5. **Destination-Specific Capability Matrix & Independent Delivery Routes:** Matrix rows represent specific registered destinations (`CH-001` and `CH-001B` appear separately) rather than collapsed platform assumptions; `Manual Pkg (Local)` is modeled separately from external API permissions; and `Direct`, `Assisted`, and `Manual` delivery routes are resolved independently.
6. **Zero Arbitrary Readiness / Health Percentages & Honest Clocks:** `ConnectionHealthPassport` reports derived operational categories and `'Not reported'` whenever `expiresAt` is `null`.
7. **Operation-Level Impact & Safe Recovery:** `calculateConnectionImpact` evaluates operation-specific dependencies so losing `reply` on `CH-002` suspends `0` publishing releases (Scenario B), while Scenario A revalidation creates an immutable `rev + 1` capability snapshot with `resumesBlockedExecutionAutomatically: false`.

---

## 3. Verification Commands

```powershell
$env:NO_COLOR='1'; npm run check
$env:NO_COLOR='1'; npm test
$env:NO_COLOR='1'; npm run lint
$env:NO_COLOR='1'; npm run build
$env:NO_COLOR='1'; $env:VAS_BROWSER_MODE='preview'; npm run test:connected-channels-v28:browser
$env:NO_COLOR='1'; $env:VAS_BROWSER_MODE='preview'; npm run test:channels-v27:browser
```

---

## 4. Known Frontend-Only Boundaries & Deferred Native Capabilities

- Live OAuth 2.0 browser redirects, token exchange, refresh rotation, and OS keychain storage are strictly excluded; all connections, grants, and credential status projections are deterministic frontend fixtures with zero secrets stored.
- Check 11 in the **Connection Test Lab** (`Live Remote Platform Authentication & Reachability`) explicitly reports `not-testable-in-frontend`.
- Local Disconnect and Simulated External Revocation execute zero network requests (`contactsExternalProvider: false`, `revokesRealExternalToken: false`) and preserve historical and `outcome-unknown` publication records for reconciliation.
