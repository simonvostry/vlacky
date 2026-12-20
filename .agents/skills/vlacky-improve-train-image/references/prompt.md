# Established train-image enhancement prompt

The base below comes from the repeated locomotive/wagon enhancement workflow saved
in `output/train-image-enhancements/prompts.json` and
`output/remaining-locomotives/prompts.json`. Catalog #1785 used that base with an
explicit ČD 1216 target paragraph. This maintained template is available from a
fresh checkout; historical prompts, photos and masters in `output/` stay private.

## Existing side-view illustration

Use this base, then append the target paragraph. Operator/color examples from the
historical batch prompt are expressed in the target paragraph so they cannot impose
ČD or Railjet markings on a different operator's vehicle.

```text
Create a higher-resolution version of this exact railway vehicle illustration as a TRANSPARENT PNG ASSET with real alpha transparency. Preserve the source's transparent background. The entire empty canvas around the train must be transparent alpha=0. Refine the small drawing into a clean detailed side-elevation railway illustration, retaining the exact proportions, original livery colors, roof, doors, all windows, bogies, wheels and existing operator markings and class numbers. Full vehicle and couplers visible. Keep flat side elevation, no perspective, no scene, no ground, no shadow. Clean cutout edges and transparent gaps around wheels and undercarriage. Output actual RGBA PNG with transparency, suitable to place on any website background. Preserve window count and door placement accurately. Preserve exact visible source markings; when unreadable keep tiny neutral strokes rather than readable invented words. Never invent or substitute another railway operator or branding.

Edit target: [verified operator and vehicle class/designation] in the supplied source illustration. Preserve [observed livery colors and their placement], [visible operator symbol and lettering at their original locations], [distinctive cab, window, door and vent arrangement], [wheel/bogie arrangement], and [roof equipment and pantograph positions]. Same perpendicular side view and orientation. Keep glazing opaque, with dark glass reflections, not transparent holes. Preserve the source overall vehicle-and-roof-equipment aspect ratio [native width]:[native height]. Do not invent a running number or other text. This is [one complete locomotive / one complete wagon / the complete articulated unit].
```

Replace bracketed fields before generation. Include only verified/visible details;
omit a field that cannot be established. Do not infer a running number from AI
output. Label additional images by role, and identify which controls livery versus
geometry. The prompt cannot replace visual inspection of the actual reference.

### Proven target paragraph: ČD 1216, catalog #1785

```text
Edit target: ČD class 1216 electric locomotive in the supplied source illustration. Preserve its precise dark-blue upper body, medium-blue side panel, pale-gray lower band, dark roof and underframe, the small white ČD symbol and České dráhy lettering at the left of the body. Preserve both sloping cab ends, all cab windows, doors, two bogies and four axles, all roof insulators and pantograph positions including the raised pantograph on the right and lowered equipment on the left. Same perpendicular side view and orientation. Keep glazing opaque, with dark glass reflections, not transparent holes. Preserve the source overall vehicle-and-raised-pantograph aspect ratio 196:58. Do not invent a running number or other text. This is one locomotive only.
```

## Photograph adaptation

When the source is a photograph, replace the request to preserve its existing
side-elevation proportions with a request to reconstruct a true perpendicular side
elevation. Preserve observed paint, markings and physical details; remove the scene,
track, perspective and cast shadows. Keep the complete vehicle and couplers. Use
verified length/geometry references when available and record what is inferred.
Follow the common-scale and width-only export rules in `docs/design.md` where they
apply. Do not inherit a GIF's aspect ratio or a different vehicle's width.

## Targeted correction

Retain the original reference and repeat its identity/livery/geometry invariants.
Ask to change only the observed defect (for example, invented operator lettering,
missing window, opaque background, or wrong pantograph position). Inspect the
corrected result before replacing the selected master.
