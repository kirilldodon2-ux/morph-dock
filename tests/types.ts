// Compiled only, never run: tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler tests/types.ts
import { mountMorphDock } from '../skills/morph-dock/src/morph-dock.js';
import '../skills/morph-dock/src/morph-dock-element.js';

const root = document.createElement('morph-dock');
const unmount: () => void = mountMorphDock(root);
unmount();

// @ts-expect-error The dock needs an element, not a selector.
mountMorphDock('.morph-dock');
