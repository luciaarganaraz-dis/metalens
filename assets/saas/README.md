# Native artwork

The seven illustrations are native HTML elements in `index.html` and `b.html`.
Their styles live in `styles-artwork.css`. Keep both page bodies in sync.
The PNG exports in this directory are reference images; the pages no longer use them.
Only photographs, the Horizon logo and individual SVG icons remain image assets in `layers/`.

Each illustration has a `data-artwork` root. Its parts have unique `data-layer`
names within that illustration, plus `data-figma-node` for tracing back to Figma.
These are decorative previews: their mock controls intentionally do not receive focus.
The real hero play/pause button and demo tabs continue to work.

| Artwork | Example animation targets (`data-layer`) |
| --- | --- |
| `assistant` | `editor`, `toolbar`, `hero`, `selection`, `headline` |
| `simulate` | `publish-actions`, `preview`, `comparison`, `before`, `after` |
| `collections` | `job-openings`, `events`, `products` |
| `forms` | `form-stack`, `submission`, `add-form`, `export-csv` |
| `analytics` | `visits`, `main-goal`, `rewrite-idea`, `day-1` … `day-10` |
| `profiles` | `editing-canvas`, `audience-menu`, `everyone`, `current-student`, `employer` |
| `dashboard` | `topbar`, `sidebar`, `metrics`, `insights`, `visits-per-day` |

Example selector: `[data-artwork="collections"] [data-layer="products"]`.
Chart day groups contain separate stroke elements, so either the whole bar or
each segment can be animated. Centered layers use CSS `translate`, keeping
`transform` available for motion without losing the original positioning.

`--art-u` scales actual CSS lengths and font sizes from the artwork container's
width (336 design units for features, 1232 for the dashboard). Avoid scaling the
whole illustration with a permanent `transform: scale(...)` or rasterizing it.

`animations-artwork.js` defines the six feature entrance sequences using these
layer selectors. Artwork stays visible in its original layout until it enters
the viewport, then animates on its own clock (about 0.8–1.2 seconds). No paused or
transparent effects are applied in advance. Layers remain visible during motion,
and animation failures fall back to the original CSS. Sequences reset only after
leaving the viewport completely. Finished animations release their effects.
Reduced motion shows the final artwork immediately, including when the preference
changes live.
