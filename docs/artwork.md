# Train artwork

[Design and image display](design.md) · [Verification](design.md#verification)

## Artwork pipeline

Use the project skill
[$vlacky-improve-train-image](../.agents/skills/vlacky-improve-train-image/SKILL.md)
for image-improvement requests. Its [prompt template](../.agents/skills/vlacky-improve-train-image/references/prompt.md)
preserves the established generation approach; the rules below own export geometry,
asset scope and presentation behavior.

[The image mapping](../src/lib/enhanced-vehicle-images.json) maps original source
paths to transparent 4× WebP UI derivatives in `public/img/enhanced/`. Shared paths
use the derivative throughout the UI. Removing a mapping restores the original.
Stored dimensions and original MCP/iTrain downloads remain unchanged.

Image masters, prompts and reference photographs stay local in `output/`. Rebuild
shared derivatives with `node scripts/prepare-train-images.mjs` only when those
masters are available; a fresh checkout already contains the active derivatives.
The exporter crops the generated artwork, fits it to the original visible height,
and restores transparent top/bottom rows. Keep couplers tight at both horizontal
ends. Do not stretch the visible drawing into the entire padded canvas or use
contain/padded composition exports.

Run `node scripts/check-train-image-edges.mjs` after image changes: it checks exact
4× dimensions, original vertical bounds and tight side spacing. AI artwork is
illustrative and may alter fine markings; never use it as specification evidence.

The Ex 250 historical set uses `scripts/prepare-ex250-images.mjs` with the same
export contract. Its original references, built-in imagegen prompts, PNG masters
and review board live in ignored `output/train-250-1992/`; final WebP derivatives
are in `public/img/enhanced/`. Catalog originals use operator-prefixed filenames
to avoid collisions between similarly named ČD and ČSD liveries. Byte-identical
existing WR/WLAB originals are reused. Vehicle forms and badges support mixed
first/second class, sleeping, couchette and baggage/postal vehicles.

`scripts/prepare-alex-881901-images.mjs` exports the Fleischmann 881901 alex
passenger set: one plain Bmz image shared by two physical pieces and a separate
ABbmdz image with München–Regensburg–Prag graphics. The 2020 manufacturer catalog
lists 495 mm for the three-coach set: 165 mm each in N gives 264 native pixels at
10 px/m. Width-only exports preserve proportions and include full-resolution zooms.
Private references, prompts and masters stay in `output/alex-881901/`. Older alex
artwork and owned pieces are separate and remain unchanged.

For a paint variation belonging to one physical model, create a unique native asset
under `public/img/owned/`, add its derivative/mapping and change only that vehicle's
image path. Preserve identity, DCC, profiles and shared catalog assets. Publish assets
before assigning a new production path. Image URLs require authentication: a 200
response containing the login page is not proof that the image loaded. Verify in an
authenticated browser or through the authorized image integration.

The app icon is a transparent close crop of Brejlovec cab glazing. Native icon assets
live in `src/app/`; `scripts/prepare-app-icon.mjs` rebuilds them from the local master.
It remains the browser/favicon asset. The top navigation starts with Soupravy and
has no app logo or separate home link.

`scripts/prepare-749-258-image.mjs` exports the individually photographed ČD 749
258-0 in red/cream with a dark blue roof and frame to its own `img/owned/` asset,
4× preview and full-resolution zoom. The private master and exact built-in imagegen
prompt are in `output/loco-749-258-0/`. Width matches the existing 749 catalog's
164 native pixels; width-only resizing retains the reconstructed silhouette rather
than forcing the catalog GIF's height. This display scale does not establish the
physical model length. The original photograph supplies the visible running number;
generated fine markings remain illustrative. Catalog liveries stay unchanged.

`scripts/prepare-749-red-blue-image.mjs` exports the photographed red/blue ČD 749
260-6 as a separate livery of catalog #1705, with a dark roof, grey bogies and red
handrails. Its private master and exact built-in imagegen prompt are in
`output/loco-749-red-blue/`. It uses the existing 749 width of 164 native pixels,
width-only reconstruction, a transparent 4× preview and full-resolution zoom.
The original photograph establishes the visible number and paint scheme; fine
generated lettering remains illustrative. Existing catalog liveries remain distinct.

`scripts/prepare-749-121-image.mjs` exports the photographed blue/red ČD 749
121-0 with pale-yellow cab-end panels as a separate catalog livery. The owned
locomotive links to that livery. Its private master and exact generation prompt
are in `output/loco-749-121-0/`. Width is 164 native pixels, matching class 749;
height follows the reconstruction. The exporter supplies the native PNG, exact
4× preview and detail zoom. Running number and colors come from the source photo;
generated fine markings are illustrative and do not establish other model facts.

The yellow/brown ČSD Uacs (Raj) artwork is exported by
`scripts/prepare-uacs-images.mjs` from the approved master in
`output/freight-uacs/`. With no native side-elevation source, it uses a 145 × 42
native PNG and a 580 × 168 WebP derivative. Width-only resizing preserves the
approved silhouette; trim transparent margins to keep couplers adjacent. The
photograph, generation prompts and full-resolution master stay local. Markings
in this reconstructed artwork are illustrative, not verified vehicle identities.

### Common scale for new freight artwork

For reconstructed freight side views, use **10 native display pixels per metre of
prototype length over buffers**, rounded to the nearest pixel. A verified N-scale
model length can corroborate this (`model mm × 160 / 1000` gives prototype metres).
This is a common physical scale, not a fixed thumbnail width: the approximately
14.5 m Uacs is 145 px; the 29.61 m Sggmrrs double wagon is 296 px. UI scale factors
above apply equally to both. Keep permanently coupled double wagons as one owned
model and one complete image; do not halve their recorded image length.

Use a true perpendicular side elevation, align wheel contact baselines, and trim
horizontal transparency to the outer coupling gear. Resize by width only to preserve
the reconstructed silhouette; never stretch every wagon into a shared width/height.
Keep the transparent 4× derivative consistent with the native canvas and verify with
`check-train-image-edges.mjs`. Compare mixed wagons on both theme backgrounds.
Record the dimension source and distinguish verified length from inferred height.
Existing catalog artwork is not silently rescaled by this rule.

`scripts/prepare-custom-dhl-image.mjs` exports the individually photographed,
weathered DB Cargo Lgs 579 with a DHL swap body to a unique `img/owned/` asset,
4× preview and full-resolution detail derivative. Its private master is in
`output/freight-dhl-custom/`; uploaded personal photographs in `x/` are excluded
from Git and deployment. The provisional 136 px width uses the Fleischmann Lgs 579
chassis length of 85 mm in N (13.6 m equivalent); measure the individual model to
confirm. The supplied 824204 listing shows a different load, so it does not establish
this physical piece's exact SKU or running number. Preserve those uncertainties.

`scripts/prepare-837708-image.mjs` exports the darker grey Fleischmann 837708
Rils with the modern blue ČD Cargo logo from `output/freight-837708/master.png`.
It uses the same 198 px width as 837715 (124 mm N-model length, 19.84 m equivalent).
Keep separate artwork, catalog livery and owned variant for these different logos;
the reference type remains Rils, ČD Cargo. Each has its own full-resolution zoom.

`scripts/prepare-sggmrrs-images.mjs` exports the empty ČD Cargo Smart GigaWood from
`output/freight-sggmrrs/master-v3.png` at 296 × 43 and 1184 × 172 px. Its 29.61 m
length comes from [Innofreight's Smart GigaWood specification](https://www.innofreight.com/wp-content/uploads/2025/04/Smart_GigaWood_EN.pdf);
the [model listing](https://www.itvlaky.cz/plosinove-n/n657009/) states 185 mm in N.
Reference photos, prompts, discarded candidates and light/dark comparison boards
remain local in `output/freight-sggmrrs/`.

`scripts/prepare-fleischmann-freight-images.mjs` exports DB DDm (6260066), DB Zags
(6660081) and AAE T2000/DHL (6660069) from local `output/freight-fleischmann/` masters.
The Fleischmann catalogs give N-model lengths of 330 mm for the two separate DDm
wagons together, 110 mm for Zags and 214 mm for the complete articulated T2000.
At the shared scale these become 264, 176 and 342 native pixels respectively.
These are model-length conversions, not independently verified prototype dimensions.
The exporter resolves integer resize rounding with transparent bottom rows, retaining
width-only artwork proportions and exact 4× canvases; the edge check still applies.

`scripts/prepare-covered-freight-images.mjs` exports the three individual Minitrix
15116 liveries, Fleischmann 837703/837715/826251 and REE NW-089 from local
`output/freight-covered/` masters. Each has its own artwork and owned record.
The REE scale is provisional: 213 mm model length gives 341 native pixels; listings
also quote 217 mm and an inconsistent 121 mm. Preserve this uncertainty in its
vehicle notes until the physical model is measured. Its loads are road semitrailers,
including their wheels, rather than containers. Transparent rounding rows may be
split between top/bottom to satisfy the unchanged alpha-bound checks without stretching.

`scripts/prepare-doubledeck-images.mjs` exports the owned ČD blue/grey/red-door
and ČSD navy/yellow-lettered double-deck liveries from private masters under
`output/wagon-107/` and `output/wagon-108/`. The supplied Fleischmann 6260093 and
6260092 set photographs guide colors/details. Unique `img/owned/doubledeck-*-v1`
assets preserve the original catalog GIFs; only the image fields of the respective
owned variant members change, through the wagon storage service. Keep their 268 px
native length, width-only proportions, transparent 4× previews and full-resolution
zoom; a photo's fine markings do not override stored identity or equipment.

The glazing refresh uses `scripts/prepare-doubledeck-glazing.mjs` and private
`output/doubledeck-glazing/` masters, creating v2 owned assets for variants 47/50.
Windows use subdued opaque grey glass with no reconstructed interior; frames and
liveries remain distinct. `scripts/prepare-bmo-1650-image.mjs` enhances catalog
Bmo #1650 from the private photograph/master in `output/catalog-1650/`, retaining
the original 268 × 46 catalog canvas and registering 4×/zoom derivatives. Original
GIFs and all identity/equipment data remain intact. Use this opaque-glass treatment
for future side elevations when interiors cannot be reconstructed accurately.

`scripts/prepare-bmo-turquoise-image.mjs` exports the photographed turquoise/cream
Bmo with blue doors as a separate livery of catalog #1650. It retains the same
268 px length, width-only proportions, opaque glazing and transparent previews/zoom.
Its private photo, prompt and master are in `output/doubledeck-photo-210608/`.
Keep it distinct from the solid-blue Bmo and blue/grey coaches with red doors.
Do not infer a manufacturer, SKU or running number from the generated lettering.

`scripts/prepare-bmo-cd-blue-image.mjs` exports the photographed medium-blue ČD
Bmo with light doors, warm-grey roof and a small cream ČD mark at upper center.
It is a separate livery of catalog #1650, retaining the 268 px length, true side
elevation and opaque glazing. Its source photo, prompt and master stay in private
`output/bmo-cd-blue-20260927/`. Keep this distinct from the brighter-blue ČD coach
with a low-left emblem, the turquoise/cream version and the ČSD-lettered coach.

`scripts/prepare-845414-image.mjs` exports the brown DB Tadgs (Fleischmann 845414)
from private `output/freight-845414/` references and masters. The
[manufacturer](https://www.fleischmann.de/fen/products/coaches-and-wagons/freight-wagons/845414-swing-roof-wagon-type-tadgs-db-ag.html)
specifies 135 mm in N: 21.6 m equivalent gives 216 native pixels. The
[DB Cargo family specification](https://ro.dbcargo.com/resource/blob/5568472/2afd73ea08813647d1b05653511aa91b/wagon-catalog-pdf-en-ro-data.pdf)
provides a silhouette cross-check (Tadgs 959: 21.64 m long, 4.249 m high); it does
not independently identify the photographed model's precise subtype. The approved
perpendicular reconstruction uses 216 × 43 native pixels, width-only 4× preview
and full-resolution zoom. Keep the manufacturer's Tadgs designation; the photograph's
apparently different fine subtype lettering and running number remain unverified.

Owned wagon #117 has a user-applied white ČD emblem in place of the DB logo.
`scripts/prepare-117-cd-image.mjs` exports its unique owned artwork from
`output/freight-117-cd/master.png`, keeping the 216 × 43 canvas and all pixels
outside the small logo patch unchanged. Its operator is ČD; the linked original
DB catalog type/livery remains intact. Private references, prompt and patch stay
in that output directory. This is a customized model, not evidence of a prototype livery.
