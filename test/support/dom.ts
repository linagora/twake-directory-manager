/**
 * A DOM for the unit tests, registered as globals before any test runs
 * (`.mocharc.json` requires this file): `window`, `document`, the element
 * classes, events. The console's code checks `typeof document` in a few
 * places and reads `window.location`; with a DOM implementation it runs as
 * in a browser, and a test can mount it into `document.body` and act through
 * clicks, keys and form submissions rather than through stub methods.
 *
 * The hand-made stubs the older tests build keep working: a stub is a plain
 * object, whatever the globals say.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import nock from 'nock';

// Node's own timers and fetch. The registrator copies every property of the
// window over the global, these included. happy-dom's `setTimeout` catches
// what a callback throws and prints it, so a test that let a timer throw
// would pass; Node's rethrow, and mocha fails the test. happy-dom's `fetch`
// sends a CORS preflight through its own HTTP client, which `nock` does not
// answer; Node's is what `nock` mocks, as it did before the DOM came.
// `FormData`, `Blob` and `File` stay happy-dom's (`new FormData(form)` needs
// them), and Node's fetch does not read them: a body made of one is sent as
// "[object FormData]". The console sends JSON only; a test that posts a form
// through fetch will need a guard here first.
const node = {
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  fetch,
  Headers,
  Request,
  Response,
  AbortController,
  AbortSignal,
};

GlobalRegistrator.register({
  url: 'http://localhost/static/console/',
  width: 1280,
  height: 800,
});

Object.assign(globalThis, node);

// happy-dom's `MediaQueryList` drops the options of `addEventListener`, the
// signal with them: a console's listener of the system's contrast stayed on
// the window when the console was unmounted, and with it the whole console,
// its page and its server's answers — a few megabytes a mount, which
// exhausted the heap over the suite. The signal is honoured here, as a
// browser does.
const mediaQueryList = Object.getPrototypeOf(
  window.matchMedia('all')
) as MediaQueryList;
const addMediaListener = mediaQueryList.addEventListener;
mediaQueryList.addEventListener = function (
  this: MediaQueryList,
  type: string,
  listener: EventListenerOrEventListenerObject,
  options?: boolean | AddEventListenerOptions
): void {
  const signal =
    options && typeof options === 'object' ? options.signal : undefined;
  if (signal?.aborted) return;
  addMediaListener.call(this, type, listener, options);
  signal?.addEventListener(
    'abort',
    () => this.removeEventListener(type, listener),
    { once: true }
  );
} as typeof mediaQueryList.addEventListener;

// happy-dom tells a `pushState` or `replaceState` that changes the hash as a
// `hashchange`, from a task of its own; a browser never does. The console
// names a page drawn already with them (its `record()`), and that event made
// it draw the page a second time, which could win over the drawing a test
// awaited. The address each of them leaves is noted here, and its event is
// stopped before any listener sees it: this listener is the window's first
// in the capture phase, which runs before the others. A hash changed by
// navigation (`location.hash = …`, a link, Back) is not noted, and its event
// reaches the console as in a browser. What is noted is forgotten after each
// test (`mochaHooks`), so that a happy-dom which stopped firing these events
// would not leave notes to swallow a real one later.
const silentHashChanges: string[] = [];
const historyPrototype = Object.getPrototypeOf(window.history) as History;
for (const method of ['pushState', 'replaceState'] as const) {
  const original = historyPrototype[method];
  historyPrototype[method] = function (
    this: History,
    ...args: Parameters<History['pushState']>
  ): void {
    const before = window.location.href;
    const hash = window.location.hash;
    original.apply(this, args);
    if (window.location.hash !== hash)
      silentHashChanges.push(`${before} ${window.location.href}`);
  };
}
window.addEventListener(
  'hashchange',
  event => {
    const index = silentHashChanges.indexOf(`${event.oldURL} ${event.newURL}`);
    if (index < 0) return;
    silentHashChanges.splice(index, 1);
    event.stopImmediatePropagation();
  },
  true
);

// No test reaches the network: a request nothing mocked is refused at once,
// in nock's words, rather than sent to whatever listens on the port — or
// to nothing, and failing late as a connection refused.
nock.disableNetConnect();

/**
 * What a test mounted and must go before the page is reset: the builder of
 * a mounted console (test/support/mount.ts) registers its unmounting here, so
 * that the hash reset below wakes no console still listening.
 */
export const beforeReset: (() => void)[] = [];

/** A real element to render into, at the top of the page, cleared after each test. */
export function page(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  return container;
}

/**
 * Root hooks, which mocha reads from a required file: a test leaves the DOM
 * as it found it. The storages, the document and the hash are shared by the
 * whole run, and a test that mounts the console must not meet what another
 * left.
 */
export const mochaHooks = {
  afterEach(): void {
    for (const cleanup of beforeReset) cleanup();
    localStorage.clear();
    sessionStorage.clear();
    document.body.replaceChildren();
    document.head.replaceChildren();
    document.title = '';
    document.documentElement.lang = '';
    // An event still due is sent with the reset's own, to no console.
    silentHashChanges.length = 0;
    window.location.hash = '';
  },
};
