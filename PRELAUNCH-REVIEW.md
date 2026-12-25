# Socialish pre-launch development review

This checkpoint continues the private Same Wavelength and Profile Studio preview. Release approval is pending.

## Functional findings

| Area | Finding | Development change |
|---|---|---|
| Profile Studio | The preview and outer application had overlapping height, viewport and overflow rules. The renderer also cleared the preview surface background after copying it to a separate layer. These are reproducible code-level contributors to empty or clipped preview areas. | The editor follows the visible viewport, owns its own scrolling, keeps its action bar available across drawer positions, and retains the rendered surface background. The exact black-screen symptom still needs an iPhone Safari retest. |
| My Circle | The development database lacked the member-suggestion RPC even though the browser called it. | Installed the existing recommendation migration. It relies on the existing search eligibility and block rules. |
| Local Tea | Development lacked the member location table and the discussion RPC stack. These are separate dependencies. | Added owner-only location persistence and sequenced saves. Discussion reads, posting, moderation and related actions still need the matching backend schema. |
| Settings | Wall privacy appeared to cover general profile privacy, and Wavelength settings were accessible only through Explore. Some advanced messaging RPCs are missing in development. | Grouped settings by purpose, clarified wall and messaging labels, and added an entry to Same Wavelength. |
| Graphics | Dark gallery tiles made dark artwork difficult to distinguish. | Added a light gallery display surface. The published artwork and catalog source are unchanged. |

## Review coverage

The interactive profile review uses fictional content and the same profile renderer as Studio. It includes theme, photo position, page/feed and post arrangement controls. The classic y2k, after dark and hopeless romantic themes have distinct layout and color settings. Their backgrounds use original CSS treatments. Photographic and animated art collections and V12-level visual polish remain open.

Advanced customization is limited to a labeled static profile section in an opaque-origin sandbox. It rebuilds permitted HTML, discards unsupported tags and attributes, limits CSS to supported visual properties, and denies network requests through the frame policy. This checkpoint supports live preview and the existing draft, undo and publish paths. Custom font uploads and broader advanced editing controls are not implemented.

## Remaining verification

- Retest physical iPhone Safari including keyboard, safe areas, editing transitions and the original black-screen symptom.
- Test the new structural arrangements with real signed-in profiles, existing customized profiles, live posts and published refresh persistence.
- Reconcile the remaining Local Tea, messaging, presence, link preview and Official Pages development schema gaps and run the full regression suite.
- Review the initial editorial Same Wavelength treatment. Distinct artwork for each collection and further match-explanation polish remain open.
- Verify privacy and moderation across all affected routes and complete an independent review of advanced profile content before release.
