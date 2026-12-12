# Script Intelligence V5

Open **Pre-Production → Script** at `/pre-production/script`. The documentary opens on block SB-042 in Core Claim. Select the wording to edit it, or choose **Propose rewrite** to compare another phrasing before changing the draft. The document selector also offers a bilingual caption tutorial and an empty script.

## A. Repository audit

Script already had a navigation entry and breadcrumb. Its URL resolved through the generic page handler. The dedicated route now mounts an editor inside the existing SvelteKit shell. The shared workspace panel, Lucide icons, Compare Versions word-diff and meaning checks, generated Research registry, and isolated browser harness all had suitable implementations to reuse.

Research, Transcript, Narrative Structure, Key Moments, Story Diagnostics and Series Studio already represent editorial material or handoff previews. Script reads sample reference identities and captured revisions in their ownership domains. The V5 frontend brief governs this implementation. The V4 studio brief and supplied screenshot informed the arrangement of the writing surface, source inspector, delivery controls and review tools. The five named root architecture documents were unavailable in this checkout. Module reports and shipped components supplied the repository context.

## B. Component architecture

The route creates one session workspace. The navigator, writing canvas and inspector read the same selected section and block IDs. Dialogs keep proposed form values private until the editor submits them. Typing updates the active block immediately. Search results, review counts, highlighted spans, delivery times and handoff warnings derive from the active data.

The desktop layout places the navigator beside the canvas, inspector and writing tools. At compact widths the inspector opens in a keyboard-accessible drawer. Focus mode expands the canvas and retains the selection. The four writing lenses control linked passages, timing, cue and review details.

## C. Implemented features

- Add, rename, move, duplicate and remove sections. Expand a section to jump to an individual block. Confirm removal before it changes the draft.
- Write narration, dialogue, on-screen text, production notes, voiceover directions, visual cues and transition notes. Edit speakers, split at a chosen text offset, merge compatible adjacent blocks, reorder, duplicate or remove them.
- Inspect a source excerpt and its captured revision. Link an entire block or select an exact passage. Review stale references and reattach displaced spans.
- Compare the original and editable proposed wording in a word diff. Generate a local sample, keep a suggestion for review, reject it, accept it or restore the original where its revision still matches.
- Record editorial decisions and reasons. Add and resolve comments. Configure project and speaker delivery rates, planned pauses, pronunciation notes, protected terms and transliterations.
- Create and review block-owned cues. Select blocks for a Storyboard, Shot List or Studio handoff, inspect outstanding requirements, and download the preview. Export the active script as Markdown, plain text or structured JSON.

## D. Data models

A working draft contains ordered sections, ordered blocks, document context, terminology, comments, proposals and review events. Blocks own typed source links, revision-aware text anchors and production cues. Snapshot records hold a frozen draft and its parent reference. A handoff captures its source document, draft, revision, selected blocks, destination-specific cue IDs and readiness warnings. Local entity IDs survive movement. Independent copies receive new owned IDs and retain their external reference targets.

The documentary fixtures connect CL-014, S-014, B-04, Scene 06 and SD-011. The tutorial supplies English and Arabic text, a long narration passage and a separate caption-review claim. The empty fixture supports authoring a script from its first section.

## E. Editing and revision integrity

- **Undo and redo.** A continuous edit in one block forms one workspace transaction. Structural changes, accepted proposals, cues and review decisions can be undone. Starting a new change after undo clears redo. Native text fields retain their own text-editing shortcuts.
- **Snapshots.** A checkpoint stores a deep-frozen copy. Creating or restoring a working draft captures the outgoing version, allocates a new draft identity and records the parent snapshot. Restoring keeps previous checkpoints available.
- **Text selection.** The native textarea supplies UTF-16 offsets, direction detection and IME composition. A captured selection includes the block ID and its text revision.
- **Anchors.** An unchanged prefix or suffix can carry an exact match through an edit. Removed, ambiguous and stale spans retain their source link and require manual reattachment. Split and merge update offsets and ownership. Reattaching words leaves their editorial approval pending.
- **Proposals and reviews.** Acceptance checks the draft ID, block ID, text revision and exact original text. Higher-risk wording requires a rationale. The decision receipt captures the reviewer, revision, prior and new states, timestamp, rationale and any acknowledged warning. Local rules flag altered quantities, claim qualification, stronger causal language, negation, quotations and protected terms.
- **Delivery.** Spoken duration in seconds is the Unicode word count multiplied by 60 and divided by the speaker or project WPM, plus planned pauses. Punctuation separates words and internal apostrophes or hyphens can join them. Non-spoken blocks contribute time only when marked for speech. Section and document totals aggregate the unrounded estimates.

## F. Mock boundaries

The supplied Skills Map and the generated registry identify 306 skills, 12 lifecycle stages, 1,932 scripts, 24 Script Development skills and 274 audit findings. Fourteen writing descriptors expose their registry IDs, capabilities, inputs, illustrative outputs and execution limits. The available map is dated September 7, 2026.

Rewrite suggestions use deterministic text rules. Source excerpts and their freshness come from local project fixtures. A reviewer owns editorial approval. Handoff previews copy selected records into an exportable package. The writing workspace performs these operations in memory.

## G. Validation results

| Check                                                         | Result                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                                    | All 264 repository tests passed, including 22 Script domain tests.                                                  |
| `npm run check`                                               | Svelte and TypeScript reported zero errors and zero warnings.                                                       |
| `npm run lint` and `npm run format:check`                     | Both passed.                                                                                                        |
| `npm run build`                                               | The static adapter produced the Script page and client assets.                                                      |
| `npm run test:script:browser` with `VAS_BROWSER_MODE=preview` | All 41 checks passed at 1440 × 900 and 960 × 640. The run detected zero uncaught exceptions or off-origin requests. |
| `npm run test:routes` and production route smoke              | All 39 routes passed in each environment.                                                                           |

Browser checks exercised native Arabic composition at a mid-line caret, keyboard focus restoration, frozen revision ancestry, protected terminology, stale proposals, explicit reattachment, handoff readiness and the plain-text download payload. See the [individual results](../verification/script-browser-results.json), [desktop workspace](../verification/screenshots/script-v5/documentary-1440.png) and [compact inspector](../verification/screenshots/script-v5/inspector-960.png).

Two early cold runs reached the route runner’s 30-second request limit. The first instrumented development request took 31.5 seconds. The runner now loads the shell once before timing route requests. Its normal cold-start command passed all 39 routes after that adjustment.

## H. Changed files

| Area                | Files                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route               | `src/routes/pre-production/script/+page.svelte`                                                                                                                                                            |
| Domain and session  | `src/lib/script/models.ts`, `fixtures.ts`, `integrity.ts`, `editing.ts`, `workspace.svelte.ts`                                                                                                             |
| Layout and controls | `src/lib/script/workspace.css` and `src/lib/components/pre-production/script/` containing `Workspace.svelte`, `Navigator.svelte`, `Canvas.svelte`, `Inspector.svelte`, `Panels.svelte` and `Dialog.svelte` |
| Forms               | `AuthoringForm.svelte`, `EditorialForm.svelte` and `ProductionForm.svelte` in the same component directory                                                                                                 |
| Verification        | `verification/script-state.test.ts`, `verification/script-browser-smoke.mjs`, `verification/run-routes-smoke.mjs`, `verification/script-browser-results.json` and `verification/screenshots/script-v5/`    |
| Project integration | `package.json`, `README.md`, `verification/README.md` and this report                                                                                                                                      |

## I. Known limitations

Drafts and checkpoints last for the mounted workspace session. Leaving the workspace or refreshing the page clears them. Export a copy before leaving. The JSON file includes the working draft, source records, snapshots and handoff previews.

The English-language meaning checks can miss paraphrases, translated claims and changes of context. Arabic text editing and word counting work locally. Editorial approval records a person's decision. Source truth, pronunciation and actual read time require independent review. The frontend has no AI execution, media processing, permanent storage, multi-user synchronization or external production delivery.
