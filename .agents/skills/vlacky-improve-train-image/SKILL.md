---
name: vlacky-improve-train-image
description: Improve or upscale locomotive and wagon images in Vlacky using the established transparent side-view prompt, 4× preview and detail zoom pipeline. Use for a Vlacky catalog/owned-vehicle URL or requests such as “improve this locomotive image” or “use our train image skill.” Supports source illustrations and photographed liveries; excludes app icons and unrelated image/design work.
---

# Vlacky: Improve Train Image

Produce a sharper illustration of the specified vehicle, preserve its identity and
livery, and integrate it through Vlacky's existing artwork pipeline. Start here;
do not search old conversations for a missing image-improvement skill.

## Locate the project and target

The skill's canonical home is `.agents/skills/vlacky-improve-train-image/` in the
Vlacky repository. Resolve symlinks before locating the repository root (three
parents above this directory). Run project commands from that root.

Read `AGENTS.md`, `docs/design.md` (Artwork pipeline, Detail image magnifier, and
Catalog facts on owned details and shared artwork), and `docs/operations.md`
(validation/deployment). These remain authoritative for implementation details;
this skill owns the reusable enhancement procedure and prompt.

Inspect the working tree before editing. Untracked artwork and preparation scripts
may belong to earlier work; leave them alone.

Resolve the requested URL to the actual catalog or physical vehicle record through
an authorized browser or read-only database access. Catalog IDs and physical vehicle
IDs are different. Identify the exact livery, original image, stored dimensions,
existing preview/zoom mappings, and every record sharing its source path. Inspect
the original with `view_image`; also inspect a current enhanced image when replacing
one. Do not infer the livery from a foreign key or filename alone. If several
liveries remain equally plausible, ask which one the user means.

## Generate with the established prompt

Read [references/prompt.md](references/prompt.md). Use its base and fill its target
paragraph from the inspected source and verified record. Keep the exact submitted
prompt beside the master in an ignored `output/<task>/` directory.

Use the available `imagegen` skill and built-in image-generation tool for generation
and edits, with `transparent_background: true`. Label the edit target and supporting
references. Use the observed local source path as the reference; view it first.
Do not substitute a resize/sharpen filter for requested AI enhancement, or switch
to a paid API/CLI fallback without the user's explicit choice.

Review the result against the source: complete silhouette/couplers, side elevation,
livery, window/door/vent placement, wheels, pantographs, markings, and real alpha.
Glazing remains opaque unless the reference specifically requires transparency.
If the result changes a material feature, make a targeted correction and recheck;
do not publish a known mismatch or turn unreadable lettering into invented facts.
If repeated corrections fail, show the remaining discrepancy instead of claiming
completion. Copy the selected master into `output/<task>/`; keep rejected versions
and private references out of public assets and Git.

For a photograph rather than an existing side-view illustration, use the photo
adaptation in the prompt reference and the relevant reconstruction/scale rules in
`docs/design.md`. Do not force the existing-GIF export geometry onto a new silhouette.

## Export and integrate

For an existing catalog illustration, adapt the focused
`scripts/prepare-1216-image.mjs` exporter or the matching existing exporter.
It follows the established `scripts/prepare-train-images.mjs` geometry contract:
transparent crop, exact 4× native canvas, original visible vertical bounds, restored
transparent top/bottom rows, tight coupler ends. Do not reuse the older
`scripts/prepare-image-preview.mjs` contain/padded trial. Avoid running a batch
exporter that would unnecessarily rewrite other artwork.

Write versioned preview WebP assets under `public/img/enhanced/` and update only
the intended entries in `src/lib/enhanced-vehicle-images.json`. Produce a detail
WebP from the same crop and geometry under `public/img/zoom/`, bounded by the
master's pixels in both axes, and update `src/lib/zoom-vehicle-images.json`.
Register the master in `scripts/prepare-vehicle-zoom.mjs` when needed for rebuilding.
Never leave a zoom mapping pointing at old artwork.

Choose scope from the request and the source-path audit:

- Existing standard catalog livery: preserve the original file and stored native
  dimensions. A source mapping is appropriate when all records sharing that path
  intentionally depict the same livery. No database write is needed in that case.
- Standard livery with a newly reconstructed native asset: follow the catalog/livery
  update rules in `docs/design.md`, retain IDs/provenance, and keep other liveries
  distinct. Do not map an old shared path onto a different livery globally.
- Individual customized model: use a unique `public/img/owned/` asset and the
  documented storage boundary. Grouped wagons require `editScope: "new-variant"`.
  Publish assets before assigning a new production path.

Do not change DCC, speed profiles, collection identities or other vehicle facts as
part of an artwork improvement. Record generated fine markings as illustrative.
Update the owning design documentation with the exporter and private master path.

## Verify and finish within the requested scope

Run `node scripts/check-train-image-edges.mjs`; run `npm run test:image-zoom` for
zoom mapping/export changes. Lint changed scripts, run `git diff --check`, and build
when shipping application mappings/assets. Use disposable databases for any tests.
Review the artwork on both theme backgrounds at native/detail and narrow sizes;
inspect the actual UI when browser access is available. A composited review board
is asset verification, not proof of a browser layout check.

If the request includes applying the change to the live app, follow the personal
Vercel deployment procedure in `docs/operations.md`. A preview-only request stops
at the review artifact. This skill does not itself authorize unrelated publication,
messages, data edits, or account changes. Inspect exact staged paths before a commit;
exclude private masters/photos, backups, credentials and unrelated work.

Verify deployment readiness and alias when deploying. Check live image loading in
an authenticated browser or an applicable authorized image endpoint; an anonymous
200 login page is not an image check. Report unavailable live verification honestly
without weakening authentication or manufacturing a session.

Report the resulting image/page, saved asset and prompt paths, whether built-in
imagegen was used, checks, deployment status if relevant, and any remaining visual
uncertainty. Do not claim pixel-exact reconstruction of AI-generated fine details.
