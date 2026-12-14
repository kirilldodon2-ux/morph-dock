# Morph Dock

![Morph Dock — Adaptive Navigation for the Web. An action becomes a section menu with a moving marker.](media/cover.png)

A floating call to action becomes a bottom navigation bar as the reader scrolls. Both states share one footprint. Works with plain HTML, CSS and JavaScript, with no build step or runtime dependencies.

**[Try the live demo](https://kirilldodon2-ux.github.io/morph-dock/)** · [Download the standalone demo](https://github.com/kirilldodon2-ux/morph-dock/releases/download/v1.0.0/morph-dock.html) · [Agent instructions](SKILL.md) · [Minimal example](examples/minimal.html) · [Interactive study](index.html) · [Browser checks](tests/check.cjs) · [The room of things ↗](https://dodon.one/)

## Try it

To run it locally, open the repository root and run `python3 -m http.server 8000 --bind 127.0.0.1`. Open [the study](http://127.0.0.1:8000/) and scroll down, then up. Use the links below to try each finish online.

| [Paper](https://kirilldodon2-ux.github.io/morph-dock/?theme=paper) | [Glass](https://kirilldodon2-ux.github.io/morph-dock/?theme=glass) | [Ink](https://kirilldodon2-ux.github.io/morph-dock/?theme=ink) |
| --- | --- | --- |
| ![Paper button becoming navigation](media/paper.gif) | ![Translucent dock above cobalt rings](media/glass.gif) | ![Dark dock with a moving light marker](media/ink.gif) |

## Add it to a landing page

Copy the two files in [src](src). Add `viewport-fit=cover` to the viewport meta tag, then put the dock after your sections, outside clipped or transformed containers. Reserve enough space below the last action for the dock and the device inset.

```html
<link rel="stylesheet" href="./src/morph-dock.css">
<div class="morph-dock" data-hero="home" data-theme="paper">
  <a data-action href="#work"><span>View work</span></a>
  <nav aria-label="Sections">
    <a href="#home">Home</a>
    <a href="#work" data-focus>Work</a>
    <a href="#contact">Contact</a>
  </nav>
</div>
<script type="module">
  import { mountMorphDock } from './src/morph-dock.js';
  const unmount = mountMorphDock(document.querySelector('.morph-dock'));
</script>
```

- Match `data-hero` to the opening section's ID, without the hash. Menu links use real page fragments. Include the opening section and use short labels. Add inline icons with `aria-hidden="true"` alongside the text. See [the full markup](index.html).
- `data-focus` identifies the menu link that receives focus when a focused action disappears. Otherwise focus follows the current section. Returning to the top restores focus to the action only if the menu held it.
- Set `data-theme` to `paper`, `ink`, `glass` or `auto`. Auto uses Paper from 08:00 until 20:00 local time, then Ink. Change the attribute at runtime. Glass uses CSS backdrop blur with an opaque fallback for unsupported browsers and reduced transparency.
- Override `--md-width`, `--md-radius`, `--md-inset` and `--md-z` on the root. Give both states a single shared width. Add bottom padding such as `calc(100px + env(safe-area-inset-bottom))` to the page and check long labels.
- Mount once the sections exist. Call `unmount()` before replacing a route or changing the set of links, then mount again. With scripting disabled, both link groups remain in normal flow.

## Use with an agent

Download [morph-dock.zip](https://github.com/kirilldodon2-ux/morph-dock/releases/download/v1.0.0/morph-dock.zip) into your project root. For a fresh project install, run

```sh
mkdir -p .agents/skills
unzip -n morph-dock.zip -d .agents/skills
```

Alternatively, copy this folder as `.agents/skills/morph-dock/` in a Codex project, or put it in your client's skills directory. Other tools can read [SKILL.md](SKILL.md) directly.

> Use `$morph-dock` on this landing page. Keep our existing links, icons and visual style. Turn the hero action into section navigation on scroll. Verify both scroll directions at 390 px and desktop width.

## Checks

With the server running and Playwright, Chrome and WebKit already available, run `node tests/check.cjs`. Set `PW` to an existing Playwright module path if needed. To select a single engine set `ENGINE=chromium` or `ENGINE=webkit`. The suite covers scroll thresholds, focus, touch, deep links, stable geometry, auto theme, reduced motion, teardown and fallback HTML.

## License

The [MIT license](LICENSE) covers the code and documentation. The cover and GIFs in `media/` are separate presentation artwork and are excluded from that grant.
