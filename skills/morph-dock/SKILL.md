---
name: morph-dock
description: Build or adapt a scroll-aware bottom navigation dock for a landing page. Use when a hero CTA should turn into section links with a moving current-section marker, stable dimensions, touch and keyboard access. For a permanent tab bar or desktop app launcher use the host navigation pattern.
license: MIT
metadata:
  author: Kirill Dodon
  version: "1.2.0"
  homepage: https://kirilldodon2-ux.github.io/morph-dock/
---

# Morph Dock

Inspect the page's actual section IDs, primary action, scroll container, fixed overlays and router. The dock follows whatever scrolls the opening section: the window, body or an inner element.

## Integrate

1. Start with [the tag page](examples/tag.html), [CSS](src/morph-dock.css) and [the tag](src/morph-dock-element.js), which starts and stops [the module](src/morph-dock.js). To control timing yourself, use [the minimal page](examples/minimal.html) and call mountMorphDock. For icons and selectable finishes see [the live demo](https://kirilldodon2-ux.github.io/morph-dock/). Keep the host typography, links and icon system. In React, call mountMorphDock in an effect and return its cleanup: the tag changes markup before hydration. In Vue, use onMounted and onBeforeUnmount or register the tag in isCustomElement. Never copy the logic into a framework component.
2. Keep the primary action and navigation as siblings in one fixed grid cell. Point data-hero to the opening section ID. Include its fragment in the menu and mark the action's menu equivalent with data-focus. Keep the shell outside transformed ancestors and reserve bottom space including the safe area. Add scroll-padding-bottom of the same size to the scrolling element, so keyboard focus does not stop behind the dock.
3. Switch into navigation after scrolling 40% of the opening section. Return below 31%. Inside this band preserve the current phase. Animate child opacity and position. Keep the shell and both hit areas the same size throughout.
4. Only the visible group can receive input. Transfer focus with preventScroll when the outgoing group contains focus. Let users scroll past with focus elsewhere. Maintain exactly one aria-current="location" on the menu's matching section link. Derive the marker from actual link geometry after resizing or font changes. A page without its sections hides the dock until they appear.
5. Use paper, glass, ink or auto. Auto follows the visitor's local clock at 08:00 and 20:00. Preserve readable solid surfaces when blur is unavailable and avoid movement when reduced motion is requested.

## Check the result

- Test forward and backward scroll at 390 × 844 and desktop width. The default 390 px layout has a shared 350 × 60 px footprint for the demo labels. At narrow widths or large text, let both layers grow together.
- Tab to the action, scroll through both thresholds and check focus. Tap each anchor, load a deep link, and check short closing sections at the bottom. Look for duplicate current links and hidden tab stops.
- If you changed the component, run the [browser suite](https://github.com/kirilldodon2-ux/morph-dock/blob/main/tests/check.cjs) from the repository. Test the host page separately. Report browser engines and whether touch was simulated.
