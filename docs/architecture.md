# Architecture

[Documentation index](../README.md#documentation)

Vlacky separates reference catalog data from physical models and saved train
compositions. It documents decoder settings and backs up current speed measurements;
it does not control hardware or write iTrain projects.

## Runtime and source ownership

Next.js App Router serves React pages and API handlers. Drizzle uses libSQL/Turso
when both `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are present; otherwise the app
uses `data/vlacky.db` through better-sqlite3. All callers await database operations.
`src/db/index.ts` also supplies atomic read/write helpers for either driver.

| Location | Responsibility |
| --- | --- |
| `src/app/` | Pages, route handlers, global styles and app icons |
| `src/components/` | Shared navigation, forms, train images and configuration editors |
| `src/db/schema.ts` | Drizzle schema; authoritative field definitions |
| `src/db/` | Connections, catalog scrapers and historical train import scripts |
| `src/lib/` | Validation, storage helpers, authentication policy, integration and theme state |
| `scripts/` | Additive migrations and image preparation/verification |
| `tests/` | Policy, theme, API, migration and integration tests |
| `public/img/` | Source/catalog images, owned variants, UI derivatives and operator logos |
| `output/`, `data/backups/` | Ignored local working artifacts and private backups |

Authentication uses Auth.js with Google and an exact verified-email allowlist.
Every protected page/API checks authorization before data access. Dedicated
integration endpoints require their own bearer token. See [authentication](authentication.md)
and [integration](itrain-integration.md) for the separate boundaries.

## Data model

The active tables are defined in [the schema](../src/db/schema.ts).

| Table | Purpose and relationships |
| --- | --- |
| `wagon_variants` | Stable identity for a group of visually identical wagon models |
| `vehicles` | Owned physical pieces; nullable variant link, individual running number, end-specific magnetic couplers, lighting, sound equipment and weathering; optional catalog/livery links, image dimensions, piece DCC address and `isTemplate` |
| `vehicle_catalog` | Reference vehicle types and prototype specifications |
| `catalog_images` | Ordered livery variants belonging to a catalog type |
| `trains` | Named compositions with category, number, route, era and notes |
| `train_vehicles` | Ordered vehicle membership and notes; the same vehicle may belong to several saved compositions |
| `decoder_manufacturers`, `decoder_models` | Shared decoder product list; normalized manufacturer names and models unique within a manufacturer |
| `vehicle_decoders` | Nullable catalog-model reference, compatibility manufacturer/model text; installed decoders belonging to a physical vehicle; nullable own address inherits the physical piece’s DCC address |
| `decoder_functions` | Functions linked to vehicle and installed decoder; category, behavior and description |
| `vehicle_speed_profiles` | One current JSON profile per locomotive with an optimistic-concurrency token |

Legacy `train_vehicles.dcc_address_override` and `lighting_decoder_address` columns
remain for compatibility; the app no longer reads/writes train-specific DCC settings.
Do not reuse them for new functionality.

`VehicleDecoders` and `DecoderEditor` share the locomotive/wagon editor. A decoder
includes manufacturer/model, sound project, manual URL, notes, functions and ordered
CV records with optional CV31/CV32 indexes. Copying a decoder makes an independent
configuration without copying its address. The DCC overview resolves inherited
addresses and flags addresses shared between vehicles. These records do not program
hardware. Validation and atomic persistence live in `decoder-config.ts` and
`decoder-storage.ts`.

`SpeedProfileEditor` supports metadata, graph/table display, advanced point editing
and validated application-format JSON import/export. Profiles retain both directions,
source/context evidence, measurement date and full precision. No revision history is
kept; decoder edits do not erase the captured profile context. Stale writes return 409.
See [the speed-profile contract](itrain-integration.md#current-speed-profile-backup).

## Routes

| UI route | Purpose |
| --- | --- |
| `/` | Redirect to `/soupravy` |
| `/prihlaseni` | Public Google login |
| `/soupravy` | Composition list; `?souprava=ID` opens in-flow details, below the selected row on mobile |
| `/soupravy/[id]` | Composition detail and vehicle ordering |
| `/lokomotivy`, `/vozy`, `/nakladni-vozy` | Shared locomotives, passenger wagons and freight wagons |
| `/lokomotivy/[id]`, `/vozy/[id]`, `/nakladni-vozy/[id]` | Vehicle identity, DCC configuration and train appearances; locomotives also have speed profiles |
| `/katalog`, `/katalog/[id]` | Reference catalog, filters and livery variants; Přidat pre-fills an owned-vehicle form |
| `/dcc` | Address overview and conflicts |
| `/vozidla` | Legacy redirect to `/lokomotivy`; older detail/edit routes remain compatible |

Trains, locomotives and wagons have `/novy` and `/[id]/upravit` forms. Catalog filters
are composable URL parameters: `typ`, `op`, `barvy`. ČSD filtering also includes
catalog entries labeled ČSD/ČD.

| API | Methods / purpose |
| --- | --- |
| `/api/vozidla`, `/api/vlaky` | GET/POST collection list/create |
| `/api/vozidla/[id]`, `/api/vlaky/[id]` | GET/PUT/DELETE item CRUD |
| `/api/varianty-vozu/[id]` | PUT quantity with expected count and explicit IDs when reducing |
| `/api/vlaky/[id]/vozidla` | POST/PUT/DELETE composition membership/order |
| `/api/vozidla/[id]/dekodery` | GET/PUT validated atomic decoder configuration |
| `/api/vozidla/[id]/konfigurace` | PUT unified wagon equipment/decoder save |
| `/api/vozidla/[id]/kopie` | POST a blank or independently configured additional wagon |
| `/api/vozidla/[id]/pouzit-nastaveni` | POST saved equipment/DCC settings to the confirmed sibling set |
| `/api/dekodery/katalog` | GET/POST decoder manufacturers and models |
| `/api/vozidla/[id]/rychlostni-profil` | GET/PUT current locomotive profile with `expectedUpdatedAt` |
| `/api/auth/[...nextauth]` | Auth.js handlers |
| `/api/mcp` | GET/POST read-only MCP tools |
| `/api/integrations/v1/snapshot` | GET collection snapshot |
| `/api/integrations/v1/images/[id]` | GET native original/PNG vehicle image |

## Catalog sources

Scrapers parse vagonWEB HTML, not a JSON API. `scrape-vagonweb.ts` reads popisy pages
for ČD, ČSD/ČD, RJ and ÖBB; `scrape-images.ts` reads their grouped livery views;
`scrape-rady.ts` reads ČD/ČSD yearly fleet pages. Catalog counts are mutable and
are not architecture constants. `designation-decoder.tsx` explains UIC letter codes.

Import scripts represent specific historical train examples, not the complete or
current collection inventory. Run them only deliberately: they write data.
See [operations](operations.md) for migration and maintenance precautions, and
[design](design.md) for current layout, themes and image scaling.

## Passenger and freight collections

`vehicles.wagonKind` and `vehicle_catalog.wagonKind` classify wagons as `passenger`
or `freight`; the default preserves existing passenger records. The field is
irrelevant for locomotives: `type` stays `loco` / `wagon`, and locomotives remain
one shared collection. `trains.kind` independently classifies a saved composition.
Do not infer either classification from a designation, class badge or train number.

`/vozy` contains passenger stock (including sleeping, restaurant, baggage and postal
vehicles); `/nakladni-vozy` contains freight stock with the same new/detail/edit
routes and DCC support. Shared server components enforce authentication and redirect
wagon detail/edit links to the correct section. `vehicleSection` owns link routing.
The vehicle type selector offers Lokomotiva, Osobní vůz and Nákladní vůz; freight
forms omit passenger class selection. Catalog filter `typ=freight` selects freight,
while `typ=wagon` selects passenger stock. Catalog add actions keep this classification.

Soupravy has Vše / Osobní / Nákladní filters (`druh`). Adding from the freight filter
preselects a freight train. Its vehicle picker offers shared locomotives and matching
wagons by default; an explicit checkbox also offers the other wagon group for mixed
formations. Changing classification never removes existing composition members.
Owned models, catalog references, decoders, profiles and integration identities retain
their existing IDs. Omitted classification in older API edits preserves stored values.

## Wagon variants and physical copies

Passenger and freight galleries show one tile per `wagon_variant_id`, with an owned
piece count. Locomotives stay individual. The grouping ID is independent of an image
URL; different liveries have different groups. Existing physical `vehicles.id`,
catalog links, templates, memberships, decoders and speed profiles are retained.
An ungrouped legacy record is displayed individually until migrated.

`wagon_variants` provides stable group identity. Shared model/artwork fields remain
on each vehicle as a compatibility projection for existing queries and integrations:
designation, operator, type/kind, class, image path/dimensions, model manufacturer,
SKU, short description, epochs/provenance, model length over buffers and catalog/livery links.
`wagon-storage.ts` is the write boundary: every normal edit updates shared fields
on all variant members in one transaction, regardless of the edited piece URL.
Legacy `editScope: "piece"` and `"variant"` both follow this rule; neither splits a
copy. Creating a genuinely different model/livery requires the explicit maintenance
API value `editScope: "new-variant"` and a shared-field change. This intentional
operation preserves the physical ID and creates a new group. The ordinary form
never offers implicit splitting. `/[id]/upravit` edits shared model fields. Physical
fields are edited inline in each detail row, with `/[id]/kus/upravit` retained as a
dedicated fallback, in both passenger and freight sections. The authorized detail
loader supplies all group members’ decoder configurations and train appearances;
client-side selection uses the physical ID in browser history. Per-piece editors
stay mounted when hidden so selecting another row preserves drafts. Inline piece
and decoder saves update local state from successful API responses instead of
refreshing a different route segment and remounting other open editors. No schema or
ownership change is involved. Legacy wagon edit URLs redirect to the shared editor.
`vehicle-edit-fields.ts` defines their field allowlists; the form sends `editMode`
(`model` or `piece`) and the server rejects cross-editor fields atomically. These
modes apply only to existing wagons. Unscoped maintenance clients retain the shared
model/per-piece equipment write contract. Forms send only changed fields, so an equipment
save from an older open form cannot undo newer shared data. A multi-piece wagon
group cannot be converted to a locomotive. Physical fields are never propagated:
DCC, notes, preserved reference notes, template status, running number, general lighting, couplers at ends A/B,
tail lights, sound decoder, speaker and weathering.
The shared editor can change catalog and livery links without replacing artwork or
other model data. Scoped saves validate that a chosen livery belongs to its catalog
reference. The model editor has no physical-piece deletion action.
Use this service/API for maintenance edits rather than changing shared SQL columns
in place. Existing direct-import scripts predate grouping: run the additive variant
migration after such imports, or migrate the importer to this write boundary.

Creating a wagon reuses an exact pictured model/catalog match, or creates a new
variant. Quantity creates separate physical rows; only the first new row receives
explicit individual configuration. Additional copies default all equipment, general lighting and weathering flags to false,
and have blank DCC, running number and notes, and no decoder/profile cloning. The quantity
editor also uses actual rows, requires an expected count and explicit IDs for a
reduction, and refuses to delete any piece still used in a composition. Explicit
piece deletion has the same membership guard; deleting an unassigned piece removes
its attached configuration through foreign keys. No automatic destructive merge
or decrement occurs.

The train picker groups variants, shows free/total counts for the current train,
and accepts a quantity or selected piece IDs. Membership always points to physical
IDs. The same physical piece cannot be added twice to one train, but can occur in
alternative saved compositions. Allocation, deletion and reorder operations use
one interactive write transaction, including their validation reads. The raw helper
uses libSQL for both Turso and local SQLite to avoid asynchronous callbacks inside
better-sqlite3 transactions. API edits to a membership must match its parent train.

## Physical equipment and weathering

`vehicles.magneticCouplerA` and `magneticCouplerB` describe fixed physical ends A/B,
not current train direction. `hasTailLights` records red tail lights separately from
the `hasLights` general-lighting flag (Yes/No, default false). `hasSoundDecoder` and
`hasSpeaker` are independently editable inventory flags for each physical piece.
Changing one never changes the other or creates/removes a decoder configuration.
Actual DCC decoder configurations, addresses and functions remain unchanged. `isWeathered` records applied weathering for
both locomotives and wagons, without changing shared artwork or variant grouping.

All six new fields are non-null booleans, default false. They are validated and saved
only on the edited physical piece, even with whole-variant edit scope. Additional
copies added through the plus/quantity controls receive defaults; explicit Duplicate
copies equipment and decoder configuration as described above. Omitted fields
preserve existing values; explicit null/string/number values are rejected.

The legacy `magnetic_couplers` column remains for compatibility. The additive equipment
migration initializes each new end from its old whole-wagon value (null becomes false)
and never resets existing end columns on repeat. Legacy non-null API edits set both
ends only if neither explicit end is supplied. End edits refresh the old projection:
same values produce true/false; mixed ends produce null. The UI uses only end fields.

General lighting has no unknown state. New records and quantity copies explicitly
default `hasLights` to false. Legacy API null is normalized to false; omission on an
edit preserves the saved value. The lighting migration converts existing nulls and
adds fallback triggers for old importers on existing nullable SQLite columns; fresh
schemas use NOT NULL DEFAULT 0. Manufacturer choices share the logo registry and
stored vehicle names; selecting a maker still writes its name without changing
catalog identity, decoder makers or prototype builders.

## Navigation and freshness

The authenticated nav enables full Next.js prefetch for the other main
overviews after hydration. The four overviews use a one-hour client cache,
the reference catalog one day, and details five minutes. New/edit pages have
no dynamic reuse on ordinary forward navigation. Keep both the full-prefetch
lifetime in `next.config.ts` and the page-level `unstable_dynamicStaleTime`
exports in sync. Recheck the simulated 45/61-minute browser test on Next upgrades.
Server queries remain authenticated and dynamic.

After collection writes, call `refreshCollection(router)` to clear the local
router cache and notify other tabs via a timestamp. Visible lists refresh on
notification or return to the tab, including changes made on another device.
On an editor, defer this refresh until a list opens. External changes in a
continuously active tab can require a manual reload. List scroll offsets
(including horizontal train rows) live in memory for the current tab.

Gallery filters and train selection read URL parameters on the client.
Use native history for same-page changes, preserving direct links and Back
for train selection. The authorized train page batches all member decoders
and functions so opening a panel needs no additional query.

Gallery and train cards disable automatic detail prefetch. Vehicle galleries
select only display, filter and grouping fields. Passenger vehicles and their
catalog classifications load concurrently after authorization.

## Collection filters

The three owned collection pages and the reference catalog compose URL filters: `op` (stored operator),
`rada` (vehicle series/designation), `pohon` (locomotive traction) and `skupina`
(passenger construction group). `collection-filters.ts` owns pure classification
and matching; the shared `CollectionFilters` control changes URLs without writes.
Each gallery calls `useCollectionFilters` once and shares that selection with
its toolbar. Labels, counts and cards update together as the dropdown closes,
while Next synchronizes the URL. Navigation persists the committed query. Gallery grouping, classification and options
are reused until collection data or the catalog category changes.
Pages authorize before queries. `CollectionToolbarProvider` exposes a navigation
slot; the page-owned `CollectionFilters` portals its controls there after hydration.
`FilterDropdown` renders the shared custom combobox/listbox; pure viewport placement
and Czech typeahead helpers live in `filter-dropdown.ts`. Its presentation does not
change filter keys, values or remembered URLs. No duplicate data query or persistent
filter configuration is introduced. Unmounting
a page removes its controls, so DCC/detail pages cannot retain stale filters.
Options come from the whole current collection,
so changing one filter does not hide the other available choices. Unsupported URL
values produce an empty result with a reset action. Filters are remembered per
collection in browser localStorage (`vlacky-collection-filters-v1:<route>`), including
catalog category and color visibility. The persistent navigation restores saved URLs
when returning via tabs or bare collection links. Explicit URL filters take precedence,
including browser Back/Forward; `filtry=1` distinguishes an intentional all-selection
from a bare URL requesting remembered state. Detail/edit routes never overwrite it.
Only whitelisted query keys are persisted; stored data can never redirect elsewhere.
Storage failures fall back to in-memory state for the current browser page. Storage
events refresh links in other browser tabs without overriding their current explicit
URL. These are per-section filters, separate from global display preferences.
Wagons are grouped before filtering, preserving full variant quantities and IDs.

Locomotive display names come from the operator-scoped, source-backed
[`locomotive-nicknames.ts`](../src/lib/locomotive-nicknames.ts) reference table; see
[the readable table and extension policy](locomotive-nicknames.md). `radaLabel` is
optional presentation metadata, while `rada` stays the original filter value.
Both owned and catalog filters reuse this mapping. If entries sharing a value
have conflicting names (including an unknown foreign class), show the number only.
No database migration, catalog/owned renaming or iTrain export change is involved.

Traction uses an explicit operator-scoped class registry, not the first digit of
arbitrary foreign numbers. It covers the current Czech catalog fleet and owned series, including electric
193/362/363/371/388, diesel Desiro 642 and GTW 646, and steam 498.0/1.
Unpowered intermediate vehicles such as 060/063 remain unclassified.
Unknown classes/operators remain `Nezařazeno`; extend the registry with evidence
when adding a new class. Sources include [ČD on 362/363](https://zeleznicar.cd.cz/zeleznicar/rozhovor/rostislav-novak--pronajate-lokomotivy-pojedou-do-nemecka-a-rakouska/-11142/18%2C0%2C%2C/),
[ČD on 751/754](https://seznam.cd.cz/zeleznicar/historie/lokomotivy-rady-t-478-4-jezdi-uz-40-let/-22395/),
[ČD on 721](https://www.cd.cz/fanshop/audio-a-video/1021-dvd-motorove-lokomotivy-2.html),
[Alstom on 388](https://www.alstom.com/sites/alstom.com/files/2025/09/04/20250904_PR_Czech_ETC_Traxx_CZ.pdf),
[mobil.nrw on Desiro 642](https://infoportal.mobil.nrw/technik/spnv-fahrzeuge/dieseltriebwagen-br-644-talent-1.html),
and [ČD on 498.1](https://zeleznicar.cd.cz/zeleznicar/tema/albatros--byla-jsi-kouzelna--nezapomeneme/-12093/19%2C0%2C%2C/).

Passenger construction groups follow the broad [vagonWEB Y/24.5 m](https://www.vagonweb.cz/popisy/popisy.php?k=CD_Y)
and [Z/26.4 m](https://www.vagonweb.cz/popisy/popisy.php?k=CD_Z) source sections,
not a claim that every member meets precisely the same UIC standard. Bdmteeo/Bmto/Bmo/Bap have
their own double-deck group. Compatible linked CD_Y/CD_Z/DLB_Z references take
precedence; older ČD/ČSD entries may resolve via an unambiguous same-designation
construction-table match. Generic source buckets (`rady`, `RJ`, historical lists)
are not themselves construction families. A mismatched operator link is ignored;
foreign unlinked or ambiguous entries stay unclassified. The separate Řada filter
always offers the stored designation. These read-only facets neither repair catalog
links nor change the authoritative collection or iTrain export.

Run `npm run test:collection-filters` for classification boundaries, combined
matching and quantity preservation. Browser review covers all three galleries,
light/dark, 390/1440 px, combined controls, no results/reset and URL refresh/Back.


Catalog filters reuse the same controls and classification. Its operator choices
come from all entries in the selected vehicle category, including freight operators.
Existing `typ` and `barvy` controls stay in the navigation; changing category clears
series/traction/family but retains operator and color visibility. The always-visible
“Resetovat filtry” clears all record filters and returns category to Vše, preserving
color visibility and the other sections' remembered selections. On the all-types view, selecting traction excludes
wagons, and selecting construction group excludes locomotives/freight even for
“Nezařazeno”. ČSD continues to include catalog entries labeled ČSD/ČD. The series
filter includes each catalog entry's numeric code to distinguish wagon subtypes.

## Model length

`vehicles.lengthOverBuffersMm` (`length_over_buffers_mm`, nullable REAL) stores the
physical model's length over buffers in millimetres, for locomotives and both wagon
kinds. It is not prototype length or image width. Unknown is null; positive finite
decimal values up to 10,000 mm are accepted. Omitted API fields preserve the current
value; explicit null clears it. Never derive this value from artwork dimensions.

The train overview sums each assigned model once, including locomotives, and
displays centimetres with up to two decimal places. Partial sums are marked
as minima. All missing lengths show as unknown. Empty trains have no readout.

It is a shared model specification: editing from any copy updates the whole
variant, and new quantity copies inherit the length. IDs, DCC and individual equipment remain intact.
Source notes stay as provenance. Populate existing lengths only from reviewed,
per-vehicle evidence; do not mistake a whole set's length for one wagon or promote
provisional/conflicting dimensions to facts. A permanently coupled unit has one
total length. The reference catalog describes prototypes, so this model-specific
measurement belongs to owned models, not a generic catalog type.

## Railway epochs

See [epochs](epochs.md) for the data contract and source policy. Owned vehicles,
catalog base artwork and individual liveries each store independent epoch lists
and provenance. Epoch filters use membership rather than scalar equality; catalog
results show matching liveries. Epochs never come from automatic class/year guesses.

## Owned descriptions and instance actions

Owned `vehicles.description` is shared across a wagon variant, distinct from catalog
reference data and epoch evidence. `reference_notes` preserves research/import text
on its original physical record; `notes` is reserved for useful individual notes.
The description migration adds nullable columns only. Content cleanup is a separate,
backed-up operation through `saveVehicle`, preserving original text and all IDs.

`POST /api/vozidla/[id]/kopie` requires normal CRUD authorization. Mode `blank` adds
one wagon with shared model values and empty physical configuration. Mode `equipment`
duplicates equipment **and**, by explicit user preference, vehicle/decoder addresses,
functions, CVs and decoder metadata into new physical and decoder IDs in a single
transaction. Running number, notes, reference notes, memberships and profiles are not
copied. Neither path alters its source; both enforce the 1000-model group limit.
The normal DELETE endpoint remains membership-guarded and cascades only configuration
belonging to that physical ID. The older quantity API remains for compatibility.

## Catalog facts and decoder configuration

`OwnedCatalogDetails` reads prototype production years, maximum speed, manufacturer
and passenger designation from the linked catalog after authorization. It does not
copy these facts into physical records or affect measured profiles. Catalog artwork
sharing is an explicit reviewed maintenance operation; see [design](design.md#catalog-facts-on-owned-details-and-shared-artwork).

Decoder editor simplification does not migrate or delete stored metadata. Hidden
name/purpose, sound-project, manual and note fields remain in full configuration
payloads and integration exports. New decoders inherit the physical address;
existing explicit overrides are retained. Shared addresses are valid, and physical
vehicle/decoder IDs remain the identity boundary. See [decoder UI](design.md#simplified-decoder-editing).


Decoder catalog GET/POST at `/api/dekodery/katalog` requires normal user authorization.
The selectors use the shared accessible dropdown and allow inline additions, with
case/whitespace-normalized uniqueness. Unknown maker/model remain allowed. Existing
installed text is retained by the additive migration, which backfills model links
where both names are known. Configuration saves resolve catalog IDs and canonical
names in the same transaction as decoder/functions, and legacy text-only clients
register normalized entries. Each installed decoder retains independent functions,
CVs and addresses; shared product selection never changes other installations.
A blank function label is stored as blank; `functionLabel` provides the category
fallback for summaries, train details and integration exports.

## Unified wagon saves

`PUT /api/vozidla/[id]/konfigurace` authorizes a user and atomically saves a wagon's
physical-field patch plus an optional complete decoder list. Shared metadata is
rejected. `saveVehicle` and `saveDecoderConfig` accept the same existing write
transaction, so a decoder failure rolls back equipment/address changes as well.
Omitted decoder data is preserved; the row editor sends it only when modified.
Decoder saves resolve the physical address inside that transaction. Ungrouped
physical edits do not create a variant. The existing separate APIs remain for
compatibility and locomotive editing; DCC remains owned by physical vehicle IDs.

## Applying settings to other models

`POST /api/vozidla/[id]/pouzit-nastaveni` applies saved equipment and DCC settings
from one wagon to every other physical model in the same variant. The request must
name the exact current sibling IDs; changed membership is rejected before writing.
One transaction updates couplers, lighting/tail lights, sound flags, weathering and
DCC address, and replaces decoder configurations with independent IDs, including
functions, CVs and preserved decoder metadata. Empty values also replace existing
values. The source, running numbers, vehicle notes/provenance, template flags,
catalog/artwork/group identities, train memberships and speed profiles are preserved.
The decoder-cloning helper is shared with Duplicate. No schema migration is needed.

## Configuration save responses

Wagon copy-to-all and unified instance-save responses carry snapshots read inside
the same write transaction, returned only after commit. Map driver rows through
Drizzle's schema converters so booleans, camelCase properties and JSON/CV arrays
match ordinary reads. Never re-query through the separate read client to construct
these mutation responses: a replica may still contain the preceding values.
The client applies returned equipment and decoder state in place, preserving row
keys and avoiding a route refresh, page reload or image remount.

`wagon-configuration-snapshot.ts` owns the transactional read and schema conversion;
`decoder-records.ts` shares function/decoder assembly with ordinary reads. This
contract is implemented for the two wagon configuration endpoints above. Older CRUD,
duplicate and standalone decoder routes retain their existing response paths; do not
assume every write endpoint has been migrated to this contract.

## Train editing and reads

The train API checks access before parsing IDs and bodies. Shared Zod schemas
in `train-input.ts` distinguish omitted fields (retain the value) from explicit
null or empty text (clear it). The editor stays open on failed writes.
`train-composition.ts` selects physical pieces and determines neighboring positions.
`train-storage.ts` owns queries and executes membership changes within one write
transaction, including availability checks, reordering and gap closure.
The overview skips decoder queries until a composition is selected. The panel
loads its members' functions. The editor loads addresses for all members and
functions for speaker vehicles, and sends only picker fields for the collection.

## Editor components

`VehicleForm` owns the draft, edit scope and submission. Its `vehicle-form/`
directory separates identity, image, catalog, model and physical piece controls.
`state.ts` builds creation and edit payloads using the same allowed fields as
server validation. Preserve the difference between changed and untouched fields.
`TrainVehicleManager` owns membership writes and ordering. `TrainVehiclePicker`
owns the selection, grouping, quantity and individual piece choices.
