/** A tiny DOM stand-in so frontend code can be tested in Node without extra packages. */

export class FakeText {
  constructor(data) {
    this.data = data;
    this.isText = true;
  }

  get textContent() {
    return this.data;
  }
}

export class FakeNode {
  /** The element that most recently received focus(). */
  static focused = null;

  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.dataset = {};
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this.ownText = '';
    this.isFragment = false;
  }

  get textContent() {
    return this.ownText + this.children.map((child) => child.textContent).join('');
  }

  set textContent(value) {
    this.children = [];
    this.ownText = String(value);
  }

  append(...items) {
    for (const item of items) {
      if (typeof item === 'string') this.children.push(new FakeText(item));
      else if (item.isFragment) this.children.push(...item.children);
      else this.children.push(item);
    }
  }

  replaceChildren(...items) {
    this.children = [];
    this.ownText = '';
    this.append(...items);
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  addEventListener(type, handler) {
    this.listeners[type] = handler;
  }

  focus() {
    FakeNode.focused = this;
  }

  /** Depth-first search for elements matching a predicate. */
  findAll(predicate, found = []) {
    for (const child of this.children) {
      if (child.isText) continue;
      if (predicate(child)) found.push(child);
      child.findAll(predicate, found);
    }
    return found;
  }
}

export const fakeDocument = {
  createElement: (tag) => new FakeNode(tag),
  createDocumentFragment() {
    const fragment = new FakeNode('#fragment');
    fragment.isFragment = true;
    return fragment;
  },
};

/** Installs the fake as the global document. Call once per test file. */
export function installFakeDom() {
  globalThis.document = fakeDocument;
}
