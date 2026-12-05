# Design and image handling

[Documentation index](../README.md#documentation)

## Approved design

Tichá galerie is the selected visual direction: crisp system sans-serif type,
restrained surfaces and blue actions, with train artwork providing the visual detail.
Hluboká modř is the default light theme; Noční galerie is the dark theme. The exact
semantic palette lives in [globals.css](../src/app/globals.css), not in study images.
Tune those shared roles instead of adding page-specific gray/blue values.

Global navigation stays at the top, with concise labels: Soupravy, Loko, Osobní,
Nákladní, Katalog and DCC. A future contextual sidebar may supplement it.
Collection add actions live in the top bar beside the account control: a
compact plus and “Přidat” in blue with a transparent background and neutral hover.
Use `CollectionActions` on Soupravy, Lokomotivy and Vozy with contextual accessible
labels and standard target sizes. Do not add a separate row above the lists.
Train selection uses a subtle gray/slate fill and slightly rounded corners, with
no enclosing border or left accent; hover uses a lighter fill. The list hides general
prose below vehicle images but keeps short `Číslo vozu:` labels. Full notes remain
available in details.

The round Google profile picture (initials fallback) opens **Nastavení a účet** on
every authenticated page. There is no separate gear button. Its panel contains
image size choices, four independent
display toggles and the **Světlý / Tmavý** theme choice, followed by **Odhlásit se**
as the final action below a divider. The display toggles are Dopravce
(logo/name), Číslo (the `Číslo vozu:` service number), Třída (class badge) and Typ
(designation, e.g. Bmz 61 or 642). They share one selection across Soupravy,
Lokomotivy, Vozy and Katalog, including read-only detail pages and train side panels.
DCC and creation/edit forms offer only the theme choice in Settings; they retain
all vehicle information.
Page titles, form fields, image alt text, model catalog numbers and freeform notes
remain visible/accessible; filters affect only explicitly marked presentation labels.
Locomotive overview tiles omit DCC addresses. Addresses remain available on locomotive
details, in their editors and in the DCC overview, independently of these toggles.
A field absent from a page has nothing to toggle there.

All default on. Keep the existing `vlacky-train-labels-hidden` browser/origin storage
key to preserve saved choices; restore before paint and synchronize across tabs,
even while a tab is on DCC or a form. Turning everything off removes pure label
rows, while preserving descriptions. The submenu fits the viewport in both themes, closes on Escape/outside click or
focus leaving it, or changing pages, and restores focus to the profile picture on
Escape. Opening it focuses the first setting. Its preference
listeners stay mounted while closed or hidden. Catalog content filters remain
separate from these display settings.

## Themes and controls

`src/lib/theme.ts` defines the `vlacky-theme` localStorage key and defensive inline
head bootstrap. The shared theme preference restores the explicit choice before paint, persists
it per browser/origin and synchronizes changes across tabs. Light is the default;
there is no OS auto-selection or database preference. If storage is unavailable,
switching still works in-page and a later reload defaults to light. Preserve the
hydration handling when changing the root layout. `ThemeChoices` lives inside Settings;
the login page retains its standalone `ThemeToggle`.

- Use `EditAction` for pencil-only edits with contextual localized accessible names
  and hover/focus tooltips. Keep text for Save, Cancel and Add.
- Use shared `ui-button` and `ui-icon-button` styles: 36px desktop targets, 14px
  action text, 6px corners; coarse-pointer targets expand to 44px. Fields are 40px.
- Entity headings are 28px, section headings 18px. Use tabular numbers for tables.
- Preserve visible keyboard focus and distinct hover, selection, disabled and error
  states. A tooltip must not be required to activate a touch control.
- Chart colors use theme variables; reverse curves also use a distinct line style.
  Display speeds with exactly one Czech decimal place; never round stored values.
- Keep operator logos and class badges in their identity colors. Dark mode gives
  operator logos a small light backing; it does not recolor train artwork.

Operator logos are registered in `src/components/operator-logo.tsx` by the stored
operator name. Unknown operators retain a text fallback. The Vogtlandbahn wordmark
uses the original [Wikimedia SVG](https://commons.wikimedia.org/wiki/File:Vogtlandbahn_logo.svg)
behind the supplied PNG preview; keep its proportions and original colors.

## Layout and image dimensions

| Surface | Display size relative to stored native dimensions |
| --- | --- |
| Catalog/vehicle overview, train composition and compact details panel | Small: 0.75×; medium: 0.9375×; large: 1.125× |
| Catalog detail | 1× |
| Wagon and legacy vehicle detail | 2×, with local horizontal scrolling when needed |
| Locomotive detail header | Up to 2×, shrinking proportionally to fit; no horizontal scroller |

The display settings submenu offers **Malé / Střední / Velké** on collection/catalog galleries and
train views. Small preserves the original size; medium and large scale artwork by
125% and 150%. Text, logos, controls, gaps and card padding keep their normal size.
Images and their allocated space scale together, retaining aspect ratios and the
relative lengths of different vehicles. Tiles wrap; train strips scroll locally.
Vehicle/catalog detail magnifiers, forms and DCC remain unchanged.

`gallery-size.ts` owns the `vlacky-gallery-size` browser preference, default small.
The root bootstrap restores it before paint; `GallerySizeControls` synchronizes it
across tabs, even while its controls are hidden on a detail or DCC page. Storage
failure still allows in-page switching. The shared `--gallery-image-scale` variable
and `galleryDimension` helper apply the multiplier without browser/CSS zoom.

The locomotive image occupies a full-width left-aligned row above identity and
metadata. Below it are equal desktop columns: DCC and train appearances left, speed
profile right; stack below `lg`. Decoder forms use container queries to fit either
half-width locomotive or full-width wagon sections.

Grid tiles use wrapping flex layout with `shrink-0`, preserving vehicle proportions.
`VehicleImage` uses unoptimized sources and inline `maxWidth: "none"` to override
Tailwind's image reset. The locomotive header deliberately uses a responsive width
expression. Long train compositions may scroll locally; the page must not overflow.

Catalog color variants pair each image with a wrapping caption directly below it.
Card width accommodates the widest displayed livery at the selected common scale;
long headings wrap within the card. Never place unbounded, non-wrapping descriptions
beside the artwork, where they can spill over neighboring cards.

## Artwork pipeline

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

## Verification

Check both themes, a narrow viewport, long Desiros, form controls, edit/cancel,
keyboard focus and remembered selection. The [2026-09-20 review](reviews/theme-2026-09-20.md)
records the implementation checks. Local image-generation boards are historical
explorations; do not reintroduce their placeholder data or abandoned palette options.

Passenger and freight wagon libraries use the same gallery tiles and shared editors.
Top navigation names them **Osobní** and **Nákladní** and wraps on narrow
screens. Both retain the compact top-bar add action and shared display preferences.
Soupravy uses quiet Vše / Osobní / Nákladní filter buttons in the same navigation
toolbar, with the selected semantic
surface. Freight forms omit passenger class controls; shared locomotives have no
passenger/freight restriction.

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

### Wagon quantities

Wagon collection tiles show one image per stable variant and an owned `N ks` badge.
Display filters affect identity labels, never the quantity. The detail route remains
the physical vehicle URL for compatibility. The full-width shared header contains
responsive artwork, the operator logo first (up to 32 px high / 160 px wide), the
vehicle name, rounded Roman-numeral epoch badges and compact known model metadata.
The model manufacturer and product number align to the right, before the hover edit
action. Locomotive and wagon headers share this component. It has no DCC sidebar
or empty length placeholder. The short owned-model description is always visible below the metadata. Epoch
evidence and original research notes remain in the editors, not in this description.
The header is followed by “Moje vozy”. Clicking a whole summary row selects that
piece and updates browser history without navigation or losing open drafts; Back,
Forward and direct URLs select the same piece. Notes sit beneath the selected row.
Train-set links and positions share the equipment/DCC summary line on every row,
wrapping only when needed. These links navigate to the train; the rest of the row
still selects the physical wagon. DCC addresses and functions share the summary line; decoder fields live inside the unified instance editor, bound to its physical ID. Missing decoder details
are described as unfilled information, never evidence that no hardware is installed.
The piece address appears once in its row; decoder readouts show an address only
when that decoder has a different explicit address. Individual piece rows
emphasize equipment icons and optional running/DCC numbers. Database IDs stay in
URLs and data attributes; multiple rows show a small 1-based ordinal, a single row
has no ordinal. Rows have edit and duplicate actions,
with accessible pencil actions. Pencils reveal on row/header hover or keyboard
focus-visible; mouse selection alone never keeps row actions visible after the pointer
leaves. Touch/coarse-pointer devices keep them visible. General lighting uses Ano / Ne, default Ne. Selection uses `bg-selected`.

The pencil beside the main wagon image opens **Upravit variantu**, containing only
shared model/artwork fields, epoch, dimensions and catalog links. The pencil on a
piece row opens an inline form for running number, DCC, couplers, lights, sound,
weathering, template status, notes and decoder configuration. Equipment uses labeled icon toggles; Save
updates the row from the saved response without route refresh, Cancel discards the draft. Errors retain the
draft. Multiple rows may stay open; switching, adding and duplicating retain drafts.
A plus button adds one wagon with blank individual configuration. Hover Duplicate
copies equipment, DCC addresses and decoder details (functions and CVs included),
with new vehicle/decoder IDs; it omits running number, notes and train membership.
This address-copy behavior is the user’s explicit preference. Inline editing includes
Delete with confirmation; close other drafts before deleting. Deleting the last wagon
returns to its collection. Train membership still blocks deletion.
Only changed physical fields are sent. The field is named **DCC adresa**: it belongs
to that piece, never to its variant. The dedicated piece URL remains available as
a fallback, including “Smazat tento kus”; the shared form cannot delete a piece. Locomotive and
new-vehicle forms remain combined. Routine edits never split a wagon group.
Quantity reductions require selecting the pieces and confirming configuration loss;
assigned pieces cannot be deleted. The train picker shows grouped availability,
a quantity control, selected artwork and an optional specific-piece checklist.

### Detail image magnifier

`VehicleDetailImage` adds a cursor-following lens to locomotive, passenger wagon,
freight wagon and legacy vehicle details. Normal galleries and composed trains keep
using the compact 4× derivatives. Larger detail artwork is loaded on first hover or
keyboard focus only. Tab focuses the image, arrows move the inspection point, and
Escape closes the lens. Pointer leave, scrolling, window blur and resizing dismiss
it. Touch gestures remain ordinary page/image scrolling.

The magnification is bounded by both actual loaded image dimensions divided by
rendered CSS dimensions and `window.devicePixelRatio`, with a maximum of 3×. An
image already at its native display-pixel limit offers no enlargement. A missing
zoom asset falls back to the loaded preview with the same pixel cap. Browser zoom
and viewport changes remeasure the available resolution. The lens uses semantic
surface/border roles, stays inside the viewport and cannot intercept pointer input.

`src/lib/zoom-vehicle-images.json` maps original paths to detail-only WebP derivatives
in `public/img/zoom/`. Rebuild with `node scripts/prepare-vehicle-zoom.mjs` when the
private approved masters and earlier export manifests are available. The exporter
uses the same approved cutouts and geometry as existing previews, retains transparent
padding and never enlarges beyond the master crop in either axis. It does not
regenerate artwork, change stored vehicle dimensions, or alter MCP/iTrain images.
A source whose artwork is replaced must have its zoom derivative rebuilt or its zoom
mapping removed too. Private masters, references and review captures stay in output/.

`scripts/prepare-1216-image.mjs` exports the ČD 1216 blue/grey livery for catalog
#1785 and livery #5896 from `output/catalog-1785/master.png`. Its prompt reuses the
established base in `output/train-image-enhancements/prompts.json`, with source-specific
livery and roof-equipment constraints. The transparent 784 × 232 preview and larger
zoom share the original 196 × 58 geometry. The GIF, catalog/livery IDs, source URLs
and stored dimensions remain intact; generated fine markings are illustrative.

### Additional operator SVGs

Logos are registered in `operator-logo.tsx`, not separate database records. Existing
operator strings automatically use the registered asset throughout galleries,
compositions and operator badges. Display height remains caller-controlled
(typically 12–16 CSS px); SVG viewBoxes preserve proportions at every pixel density.
ZSSK and ZSSK Cargo have distinct registrations. DB retains its plain DB mark;
DB Cargo uses a horizontal mark with the original black lettering to its right.

| Asset | Source / attribution | License and adaptation |
| --- | --- | --- |
| `logo-cd-cargo.svg` | [ČD Cargo, a.s., via Wikimedia](https://commons.wikimedia.org/wiki/File:Logo_cd_cargo.svg) | Commons PD-textlogo; intrinsic dimensions normalized, vector artwork retained |
| `logo-zssk.svg` | [ZSSK logo, converted by Marsupilami from operator vector data](https://commons.wikimedia.org/wiki/File:%C5%BDelezni%C4%8Dn%C3%A1_spolo%C4%8Dnos%C5%A5_Slovensko_logo.svg) | Commons PD-textlogo; original viewBox and artwork retained |
| `logo-zssk-cargo.svg` | [ŽSR attribution, via Wikimedia](https://commons.wikimedia.org/wiki/File:ZSSK_Cargo.svg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); explicit intrinsic dimensions added, artwork unchanged |
| `logo-db-cargo.svg` | [Communication DB Cargo France, via Wikimedia](https://commons.wikimedia.org/wiki/File:DB-Logo-data.svg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); horizontal adaptation retains original paths/colors, moves DB by −0.7 horizontally and Cargo by (120, −74.729), viewBox 253 × 70; this derivative remains CC BY-SA 4.0 |

The remaining named companies in the collection/catalog are covered by SVGs too:

| Asset / stored operator | Source / attribution | License and adaptation |
| --- | --- | --- |
| `logo-sncf.svg` / SNCF | [French Wikipedia SVG, sourced from SNCF's brand portal](https://fr.wikipedia.org/wiki/Fichier:Logo_SNCF_(2011).svg) | Registered trademark; rights remain with SNCF; original gradient and paths retained, editor metadata removed |
| `logo-dlb.svg` / DLB | [Länderbahn route-map vectors via Wikimedia](https://commons.wikimedia.org/wiki/File:L%C3%A4nderbahn_logo.svg) | Commons PD-textlogo; original paths/colors retained, explicit viewBox added |
| `logo-aae.svg` / AAE | [AAE vectors converted by Imalipusram via Wikimedia](https://commons.wikimedia.org/wiki/File:AAE_Ahaus_Alst%C3%A4tter_Eisenbahn_logo.svg) | Commons PD-textlogo; original artwork/viewBox retained |
| `logo-hz-cargo.svg` / HŽ Cargo | [HŽ Cargo's official website SVG](https://www.hzcargo.hr/wp-content/uploads/2023/07/header-logo.svg) | Rights remain with HŽ Cargo; artwork unchanged |

These four assets embed source descriptions and contain only self-contained vectors
(including internal gradient/clip references). DLB uses the Länderbahn company mark;
AAE keeps its own identity rather than substituting a successor's logo. Logos identify
the stored company; the registry does not automatically select marks by historical era.
Wagon, legacy vehicle and catalog detail headings now use the same `OperatorLogo`
as galleries and train panels, retaining the operator display toggle. Catalog metadata
still spells out the operator name. Unknown/blank values retain text/no-logo fallback.
No collection records or operator strings are changed by adding assets. Long URLs in
vehicle notes wrap on narrow screens; catalog livery actions wrap below the artwork
when they cannot fit beside it.

DB Cargo and ZSSK Cargo SVGs embed source/author/license descriptions. Keep those
credits and the derivative licenses with redistributed assets. Dark mode continues
to use the shared light backing behind operator logos without recoloring them.

### Model manufacturer logos

`ManufacturerLogo` replaces model-maker text in locomotive/wagon/legacy vehicle
parameters and the train details panel. It does not add another label row to galleries.
Model manufacturers remain stored as text; missing values are not inferred from
artwork or catalog links. Catalog prototype builders and decoder manufacturers are
separate fields and retain their existing presentation. No database migration is needed.

Vehicle creation/editing uses a manufacturer dropdown sourced from the shared
`model-manufacturers.ts` logo/name registry plus distinct model makers already stored
on vehicles. Choices are loaded server-side after authentication. Known aliases show
their canonical label; merely opening/saving does not rewrite the stored name.
“Jiný výrobce…” allows an additional name, which becomes a choice after saving.
Unknown manufacturers remain usable without a logo; blank stays “Nevyplněno”.

The registry covers the collection's Fleischmann, Minitrix, REE Models and Sudexpress.
Matching ignores case, accents and extra spaces; REE Modèles and Sud Express are
explicit aliases. Unknown names retain readable text. Logos preserve proportions,
fit within 112 × 24 CSS px (64 × 16 in the panel), have accessible names and a title,
and are not affected by the operator display toggle. Dark mode shares the operator
logos' light backing. Sudexpress's official white mark uses a navy backing in both themes.

| Asset | Original source | Preparation / rights |
| --- | --- | --- |
| `manufacturer-fleischmann.svg` | [Wikimedia source credited to Gebr. Fleischmann GmbH und Co. KG](https://commons.wikimedia.org/wiki/File:Logo_FLEISCHMANN.svg) | Commons PD-textlogo; retains original red wordmark paths, omits frame/tagline for small display |
| `manufacturer-minitrix.svg` | [Märklin's Minitrix 2026 catalog, cover](https://streaming.maerklin.de/public-media/m/nht26/minitrix_nh2026/DE_minitrix_nh2026_Online.pdf) | Original green vector wordmark paths extracted without tracing; rights remain with Gebr. Märklin & Cie. GmbH |
| `manufacturer-ree-modeles.svg` | [REE's 2025 H0 catalog, cover](https://catalogues.ree-modeles.com/2025-ree-ho/2025-Catalogue-REE.pdf) | Original emblem/REE paths and outlined MODELES glyphs; omits tagline; rights remain with Rails Europ Express |
| `manufacturer-sudexpress.png` | [Sudexpress official website logo](https://www.sudexpressmodels.eu/Content/img/logo.png) | Original transparent 220 × 50 PNG, metadata removed without resampling; no genuine vector found in the inspected sources; rights remain with Sudexpress |

SVG assets embed source descriptions, use self-contained paths, and contain no fonts,
scripts, external references or embedded raster images. Sudexpress stays a PNG rather
than a raster wrapped in SVG; its 50 px source height covers the 24 px Retina rendering.
Research PDFs, source downloads and review captures stay in ignored output/.

### Physical equipment controls

Wagon edit forms use a magnetic-coupler dropdown: none, one end, or both ends.
Only the one-end choice reveals an A/B selector. Existing A-only/B-only values
remain intact; A/B still identify fixed physical ends, not train direction.
Red tail lights, **Zvukový dekodér** and **Vestavěný reproduktor** use independent
checkboxes (separate toggle buttons in the inline piece editor).
Unchecked means No. General lighting is a separate Ano / Ne dropdown, default Ne;
legacy unknown values become Ne and are not reinterpreted as tail lights.
The independent “Patinováno” checkbox is available for both locomotives and
wagons. These settings always describe the selected physical piece, not its siblings.

Wagon piece lists use a consistent outline icon row for magnetic couplers, tail
lights, sound decoder, speaker, weathering and lighting. Each icon has a localized accessible name
and hover/focus tooltip. Active states have a blue tint and checkmark; inactive
states have a muted icon and minus. Couplers show A, B or 2 for equipped ends.
DCC addresses remain text. Forms pair the same icons with their explicit labels.
The train picker identifies variants containing a speaker and shows equipment icons
for each selectable piece. Only active equipment appears in the ordering table
and train side panel. A speaker wagon not directly behind a locomotive gets
a quiet placement hint; the user chooses the order and no automatic reorder occurs.
Speaker wagons show a pre-drive sound reminder, named decoders with effective DCC
addresses (including overrides), and recorded sound functions in both train details
and the ordering table. Missing addresses/configurations are explicit; no decoder
is guessed when several are installed.
Equipment is not hidden by the four identity display toggles. Quantities and shared
artwork keep their previous behavior.

### Collection filtering

Locomotive/wagon galleries and the reference catalog place compact wrapping filters
in the top navigation, beside the section links on sufficiently wide screens:
Dopravce + Řada everywhere, Pohon for locomotives, Konstrukční skupina for passenger
wagons. Use shared `FilterDropdown` controls with accessible labels and “Dopravce: vše”-style
empty choices, a compact result count and an always-visible reset icon named
“Resetovat filtry”. The controls wrap within the navigation on smaller screens;
there is no separate filter strip above the tiles. The popup is an app-rendered
list with theme surfaces, a selected checkmark and an internal thin scrollbar only
when needed. Its portal is positioned within the visible browser viewport; it
opens below the trigger unless the measured list fits better above. It grows to
its content height, up to 640 px or the available viewport space. Short and medium
lists open fully; only longer lists or constrained viewports need internal scrolling.
Text wraps within options. Native form dropdowns elsewhere are unchanged.

Dopravce uses existing operator logos in both options and the selected field. Logos
retain their proportions, with bounded widths for long wordmarks and the shared
light backing in dark mode. ČSD/ČD shows both marks to distinguish it from ČSD.
Missing logos, unavailable values and the all-selection retain text. Operator names
stay available to screen readers, hover tooltips and keyboard typeahead; filter
values and stored collection data remain unchanged. These controls are independent
of the show/hide operator preference for vehicle artwork.

The [select-only combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/)
keeps focus on its trigger and exposes the active option
through `aria-activedescendant`. Arrows, Home/End, Page Up/Down and accent-insensitive
typeahead move through choices; Enter/Space or a click selects. Escape, Tab,
outside clicks and page scrolling close without applying an unconfirmed choice.
Opening another dropdown closes the first. Scrolling the list never scrolls the
page. Pending navigation guards activation while retaining keyboard focus.

Wagon counts describe variants; each
tile retains its owned-piece count. Traction always offers electric/diesel/steam,
including an empty category. Unclassified records use “Nezařazeno”. The passenger
Y/Z labels explicitly include related designs and source-section lengths.

Locomotive Řada choices show the verified nickname or product name followed by the
unchanged series in parentheses, e.g. **Brejlovec (754)**. Sort by the displayed Czech
name; keep distinct series as separate choices even if they share a nickname.
Unknown or ambiguous entries retain their series. The [reference table](locomotive-nicknames.md)
records sources and operator scope; wagon series labels retain their existing wording.

These controls filter records and are separate from the top navigation's four
show/hide-label preferences. Choices combine, live in the page URL, and are remembered
per section across navigation, refresh and later visits in this browser. Explicit URLs
win over saved state. Reset clears the current section, including catalog category,
while retaining color-variant visibility. Controls remain usable by keyboard. Pending navigation disables controls to avoid conflicting
updates. On narrow screens the fields wrap; no horizontal page overflow is allowed.


The catalog uses the same filter row with a count of reference types, replacing
its previous fixed four-operator buttons. Category and “Barevné varianty” controls
stay in the top navigation. Traction/construction controls appear only for relevant
categories (both in Vše); all available catalog operators are selectable.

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

## Vehicle length

The shared vehicle form has an optional **Délka přes nárazníky (mm)** numeric field
alongside model information. Help text distinguishes physical model length from
prototype length and explains individual wagons versus permanently coupled units.
Locomotive, passenger/freight wagon and legacy vehicle details show the value in mm
with a Czech decimal comma, or **Nevyplněna**. Gallery tiles stay compact. The field
does not alter artwork sizing or gallery scale.

Epochs use six compact, independent Roman-numeral checkboxes in vehicle editing.
Catalog detail views show their joined label with source notes collapsed by default.
Owned detail headers use Roman-numeral badges; evidence remains in the editor.
Use the shared Epocha dropdown in collection/catalog toolbars; do not add badges
to every gallery image. Unknown is displayed as Nevyplněna. See [epochs](epochs.md).

## Catalog facts on owned details and shared artwork

The owned header reads production years, maximum prototype speed and prototype
manufacturer directly from its linked catalog entry. These are read-only reference
facts, separate from the physical model's manufacturer, dimensions and measured
speed profile. Passenger wagons also show the letter legend; Bap uses the historical
ČSD meaning (B = second class, a = four axles, p = double-deck, pre-1983), from
[vagonWEB's historical table](https://www.vagonweb.cz/oznacovani/m_pismena_CD.php).
Do not apply the passenger legend to freight wagons or locomotives.

When enhancing a standard livery, update the matching `catalog_images` row to the
same approved native asset and dimensions as the owned variant, and update the
catalog cover when that is the intended representative livery. Check the actual
paint and markings, not just the existing foreign key. Correct a mistaken owned
livery link through `saveVehicle` so the whole wagon group stays consistent.
Retain catalog/livery IDs and original source URLs, and keep other liveries distinct.
Do not infer a global source-path mapping from an owned image: old source paths may
be reused by different catalog records. No automatic promotion occurs on ordinary
model edits, since custom paint/weathering belongs only to the owned model.
Catalog detail artwork uses the same responsive image and native-resolution zoom
as owned details. Existing original files remain available for provenance.

For Bap catalog #1530, the yellow-striped ČSD livery #5116 uses the approved
`doubledeck-108-v2` artwork. Owned variant #50 links to #5116. The later #5117
image without the side stripes remains separate; it is not a duplicate.
Its imported mixed-class flag is corrected to second class: lowercase `a` in Bap
must not be interpreted as uppercase `A` by the catalog importer.

## Simplified decoder editing

Decoder forms show functions first. Manufacturer/model selection and CV records
are inside the collapsed “Pokročilé nastavení” section. The CV heading/count and
Add CV action share one row, with records directly below and no nested CV disclosure.
CVs are optional reference records; saving them does not program hardware.
Name/purpose, sound project, manual URL and decoder notes are hidden in
both editor and summary; existing values remain stored and round-trip unchanged.
New configurations receive the internal name `Dekodér`, with no name input.
Wagon inline decoder forms use the address from the physical wagon row and omit
the duplicate address input. Locomotive forms retain their vehicle address input.
New decoders inherit that address. An existing imported explicit decoder address
is preserved and shown in a small disclosure only for that decoder; clearing it
restores inheritance. The ordinary form does not offer a new override field.
Multiple wagons may intentionally share an address and function key for lighting;
the DCC overview presents these shared addresses neutrally, not as an error.
The “Kopírovat z existujícího dekodéru” template picker keeps the target vehicle's
address and creates an independently editable decoder. In contrast, Duplicate and
“Použít pro ostatní vozy” intentionally copy the source vehicle address and any
explicit decoder addresses as well as the decoder configuration.


Decoder manufacturer/model controls now select from the shared decoder catalog.
The model dropdown is limited to the chosen manufacturer. Each dropdown offers
an explicit inline addition, saved with “Přidat do seznamu”; cancelling the decoder
form does not remove an explicitly added catalog entry. Changing manufacturer
clears the model selection. Missing information remains “Nevyplněn”. Existing
unlinked text is shown without silently losing it.

Function custom names are optional: a blank name displays its category (Světla,
Zvuk, Ostatní); changing category updates the fallback, while a custom label stays.
No function number or equipment is inferred from this choice. Function 0 remains
an explicit configurable key. CV records are inside the collapsed “Pokročilé
nastavení” section, as are existing independent address overrides. Stored CVs and
hidden metadata are preserved when saving the simpler form.

## Unified wagon instance editor

Passenger and freight rows have one pencil for all physical settings, including
decoder/model selection, functions and advanced CV records. Shared vehicle artwork
and catalog metadata remain in the separate header editor. One Save/Cancel applies
to the whole instance draft. Compact running-number and DCC inputs share a wrapping
row with equipment toggles. A single magnetic-coupler control cycles through none
(−), one (1) and both (2); stored end information is preserved until edited. State
indicators reserve a fixed width to prevent shifting, and active checkmarks/counts
use the semantic success green in both the editor and read-only equipment badges.
The shorter address input still accepts the existing 1–10239 range. Notes/template metadata are collapsed.

Each row shows its address and comma-separated functions inline (e.g.
“DCC 69 — F2 Světla”), wrapping only when needed. Explicit decoder address overrides
remain distinguished. There is no separate decoder summary line or secondary edit
button. Drafts survive selection and other instance saves. Save errors retain the full draft. Wagon deletion and
removing an installed decoder use the shared inline Yes/No popover directly above
the triggering button, with No initially focused, Escape cancellation and focus
restoration. No browser `confirm` is used by these controls. Decoder removal stays
a draft change until the unified Save; wagon deletion is immediate after Yes and
still respects train-membership and other-open-draft guards.

The third wagon-row hover action, “Použít pro ostatní vozy”, uses an arrow into
stacked squares to distinguish applying settings from Duplicate. It appears only
when siblings exist. Its inline Yes/No confirmation names the number of targets,
warns about replacing equipment, addresses and complete decoder configuration
(including empty values), and explains that individual numbers/notes are preserved.
Save or cancel all open drafts before applying. The source remains unchanged;
success updates sibling rows in place. Failures show an error and allow retry.

Wagon details place “Zobrazit v soupravě” links beside the collection back link.
Each opens the composition list with that train’s details expanded. Links follow
the selected physical piece, update when switching copies, and show every saved
composition containing that piece; unassigned pieces have no train link.
