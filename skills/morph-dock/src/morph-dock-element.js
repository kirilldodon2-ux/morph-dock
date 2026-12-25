import { mountMorphDock } from './morph-dock.js';

// <morph-dock data-hero="home">: the browser starts and stops the dock with the element.
// All behaviour stays in morph-dock.js. The check keeps the import safe on a server.
if (globalThis.customElements && !customElements.get('morph-dock')) {
  customElements.define('morph-dock', class extends HTMLElement {
    #unmount;
    #changes = new MutationObserver(() => this.#mount());

    connectedCallback() {
      this.classList.add('morph-dock');
      this.#mount();
    }

    disconnectedCallback() {
      this.#stop();
    }

    #mount() {
      this.#stop();
      if (this.querySelector('[data-action]') && this.querySelector('nav a[href]')) {
        this.#unmount = mountMorphDock(this);
      }
      this.#changes.observe(this, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'data-hero'],
      });
    }

    #stop() {
      this.#changes.disconnect();
      this.#unmount?.();
      this.#unmount = null;
    }
  });
}
