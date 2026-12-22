# Socialish profile studio graphics

| Collection | Styles |
| --- | ---: |
| Glitter graphics | 25 |
| Blinkies and stamps | 40 |
| Decorative dividers | 35 |
| Pixel graphics | 50 |
| Quotes and sayings | 60 |
| Animated graphics | 30 |
| Little doodles | 40 |
| Decorative lettering | 25 |
| Total | 305 |

## Review decisions

The exported review matched 106 of the 108 existing style IDs. The 84 approvals retain their original artwork or lettering treatment. Twenty rejected designs were replaced. The two flagged designs were revised as plum lacquer kiss and midnight vinyl. The two skipped designs, beating hearts and floating bubbles, were inspected and retained. The catalog adds 197 styles. All 108 original IDs still resolve in saved profiles.

## Implementation

The collection picker, search and nine aesthetic filters work together. The gallery, studio preview and published profile share the artwork renderer. A saved graphic can carry the alternate color where offered. Placement, size, alignment, opacity, editable text and animation settings continue to use the existing customization data. The 125 typographic styles use text and CSS, with the existing fonts and text-editing controls. The other 180 styles have individual artwork files, with 32 additional alternate-color files. Animations use the shared reduced-motion-aware stylesheet and keep a static frame when motion is disabled.

## Verification

- Decoded all 212 referenced artwork files and checked each contained transparent and visible pixels. Inspected a rendered sample of the new art.
- Checked all 305 catalog IDs for uniqueness and aesthetic metadata. Compared the gallery and published placement renderer outputs for every default style, including asset URLs and default lettering.
- Checked saved-settings round trips, color variants, animation settings and the existing 30-graphic placement limit.
- The 164 new artwork files add 213,912 bytes before transfer compression. Images use lazy loading and asynchronous decoding. The gallery renders one collection at a time.
- Outstanding checks include animation timing in a browser, real-device Safari layout, and a signed-in, end-to-end publish test. The local renderer checks use a DOM test double, so they cover markup and settings rather than browser layout.
