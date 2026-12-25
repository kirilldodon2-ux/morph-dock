import { mountMorphDock } from './morph-dock.js';

// <morph-dock data-hero="home">: the browser starts and stops the dock with the element.
// All behaviour stays in morph-dock.js. The check keeps the import safe on a server.
if (globalThis.customElements && !customElements.get('morph-dock')) {
  customElements.define('morph-dock', class extends HTMLElement {
    #unmount;
    #parts = [];
    #changes = new MutationObserver(() => this.#mount());

    connectedCallback() {
      this.classList.add('morph-dock');
      this.#mount();
    }

    disconnectedCallback() {
      this.#changes.disconnect();
      this.#stop();
    }

    // A new label or badge changes nothing here. Another action, menu, link or address starts the dock again.
    #mount() {
      const links = [...this.querySelectorAll('nav a[href]')];
      const parts = [this.querySelector('[data-action]'), this.querySelector('nav'), this.dataset.hero,
        ...links, ...links.map(link => link.getAttribute('href'))];
      if (this.#unmount && parts.length === this.#parts.length && parts.every((part, index) => part === this.#parts[index])) return;
      this.#stop();
      this.#parts = parts;
      if (parts[0] && links.length) this.#unmount = mountMorphDock(this);
      this.#changes.observe(this, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'data-hero'],
      });
    }

    #stop() {
      this.#unmount?.();
      this.#unmount = null;
    }
  });
}
