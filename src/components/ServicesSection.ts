/**
 * _Services_ on an account's card (#420): the state of each Twake service
 * the server sets up for the account — its mailbox, its calendar, its
 * Workplace instance — and _Set up again_ on one that is not ready, for
 * whoever may write the account.
 *
 * Folded, read when opened, as the History and _Who administers this_ are:
 * each service is asked by the server at each read, and may take seconds.
 * A read that failed says why in the section, and is tried again when the
 * section is opened again. Nothing is polled: a service being set up is
 * said so, and the next opening of the card reads it again.
 *
 * @module twake-directory-manager/components/ServicesSection
 */

import type { ServiceStatus } from '../api/accountServices';
import type { Translator } from '../i18n';
import { background, type Reporter } from '../shared/background';
import { html, render, type SafeHtml } from '../shared/html';

export interface ServicesSectionOptions {
  translator: Translator;
  /** The state of each service of the account */
  load(): Promise<ServiceStatus[]>;
  /**
   * Set one up again, answering its state afterwards; none for a caller
   * who may not write the account, offered nothing
   */
  setup?: (service: string) => Promise<ServiceStatus>;
  /** Say the result of a setup to everyone */
  toast(message: string, isError?: boolean): void;
  report?: Reporter;
}

/**
 * Whether the server's address of an instance may be a link: an absolute
 * http(s) address. Any other is shown as text: a `javascript:` link would
 * run in the console.
 *
 * @param url as the server gave it
 */
export function linkable(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/** The status of the HTTP answer a request failed with, if any. */
const statusOf = (err: unknown): number | undefined =>
  (err as { status?: number } | null)?.status;

/** What a failure says: the server's words, or what was thrown. */
const reasonOf = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

/** The services of an account, folded on its card. */
export class ServicesSection {
  /** Read, or being read: opening it again reads nothing */
  private read = false;

  constructor(private readonly options: ServicesSectionOptions) {}

  private t(key: string, values?: Record<string, string>): string {
    return this.options.translator.t(key, values);
  }

  /** A word the catalogue may not have: the server's own word then. */
  private known(prefix: string, value: string): string {
    const said = this.t(`${prefix}.${value}`);
    return said === `${prefix}.${value}` ? value : said;
  }

  /** The folded section. */
  markup(): SafeHtml {
    return html`
      <section class="dc-card dc-services-card">
        <details class="dc-detail-fold" data-services>
          <summary>${this.t('services.title')}</summary>
          <div data-services-body></div>
        </details>
      </section>`;
  }

  /**
   * Read the services the first time the section is opened, and again on
   * the next opening after a failed read.
   *
   * @param container what the card was drawn into
   */
  bind(container: HTMLElement): void {
    const fold = container.querySelector<HTMLDetailsElement>('[data-services]');
    const body = fold?.querySelector<HTMLElement>('[data-services-body]');
    if (!fold || !body) return;
    fold.addEventListener('toggle', () => {
      if (!fold.open || this.read) return;
      this.read = true;
      background(
        async () => {
          this.read = await this.start(body);
        },
        'readServices',
        this.options.report
      );
    });
  }

  /** Read the list into the body: false when the read failed. */
  private async start(body: HTMLElement): Promise<boolean> {
    render(body, html`<p class="dc-muted">${this.t('app.loading')}</p>`);
    let statuses: ServiceStatus[];
    try {
      statuses = await this.options.load();
    } catch (err) {
      const status = statusOf(err);
      render(
        body,
        html`<p class="dc-muted${
          status === 403 ? '' : ' dc-error-block'
        }" data-services-failure>${
          status === 403
            ? this.t('services.refused')
            : status === 404
              ? this.t('services.notFound')
              : this.t('services.unread', { reason: reasonOf(err) })
        }</p>`
      );
      return false;
    }
    if (!statuses.length) {
      render(body, html`<p class="dc-muted">${this.t('services.none')}</p>`);
      return true;
    }
    render(
      body,
      html`<ul class="dc-services-list">${statuses.map(
        status =>
          html`<li class="dc-services-item" data-service="${
            status.service
          }" tabindex="-1">${this.rowMarkup(status)}</li>`
      )}</ul>`
    );
    for (const row of body.querySelectorAll<HTMLElement>('[data-service]'))
      this.bindRow(row);
    return true;
  }

  /** One service: its name, its state, why, its address, Set up again. */
  private rowMarkup(status: ServiceStatus): SafeHtml {
    const name = this.known('services.name', status.service);
    const { url, message } = status;
    return html`<span class="dc-services-name">${name}</span>
      <span class="dc-state dc-service-${status.state}" data-service-state>${this.known(
        'services.state',
        status.state
      )}</span>
      ${
        url
          ? linkable(url)
            ? html`<a class="dc-services-url" href="${url}" target="_blank"
                rel="noopener" data-service-url>${url}</a>`
            : html`<span class="dc-services-url" data-service-url>${url}</span>`
          : ''
      }
      ${
        // Named with its service, the words shown first (label in name)
        this.options.setup && status.state !== 'ready'
          ? html`<button type="button" class="dc-button" data-service-setup
              aria-label="${this.t('services.setupNamed', {
                service: name,
              })}">${this.t('services.setup')}</button>`
          : ''
      }
      ${
        message
          ? html`<p class="dc-muted dc-services-message" data-service-message>${message}</p>`
          : ''
      }`;
  }

  /** Set up again, offered on the row. */
  private bindRow(row: HTMLElement): void {
    const button = row.querySelector<HTMLButtonElement>('[data-service-setup]');
    const service = row.dataset.service;
    if (!button || !service) return;
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      background(
        () => this.setup(row, button, service),
        'setupService',
        this.options.report
      );
    });
  }

  /**
   * Set a service up again, and show the state it answers. The button is
   * inert meanwhile through `aria-disabled`, not `disabled`, which would
   * throw the keyboard's focus off it before the setup even starts.
   */
  private async setup(
    row: HTMLElement,
    button: HTMLButtonElement,
    service: string
  ): Promise<void> {
    const setup = this.options.setup;
    if (!setup) return;
    const name = this.known('services.name', service);
    const busy = (on: boolean): void => {
      for (const attribute of ['aria-disabled', 'aria-busy'])
        if (on) button.setAttribute(attribute, 'true');
        else button.removeAttribute(attribute);
    };
    busy(true);
    let status: ServiceStatus;
    try {
      status = await setup(service);
    } catch (err) {
      busy(false);
      this.options.toast(this.setupFailure(err, name), true);
      return;
    }
    // The keyboard stays where it went meanwhile (a panel opened over the
    // card); still on the row, or lost with nothing focused, it goes on the
    // button still offered, or on the row once ready, the button gone
    const active = document.activeElement;
    const here = !active || active === document.body || row.contains(active);
    render(row, this.rowMarkup(status));
    this.bindRow(row);
    if (here)
      (row.querySelector<HTMLElement>('[data-service-setup]') ?? row).focus();
    if (status.state === 'error')
      this.options.toast(
        this.t('services.setupFailed', {
          service: name,
          reason: status.message || this.known('services.state', 'error'),
        }),
        true
      );
    else
      this.options.toast(
        this.t('services.setupDone', {
          service: name,
          state: this.known('services.state', status.state),
        })
      );
  }

  /**
   * Why the server refused a setup, in words. A 400 is the server's own:
   * the account not meant to have the service, or a name it does not know.
   */
  private setupFailure(err: unknown, service: string): string {
    switch (statusOf(err)) {
      case 403:
        return this.t('services.setupRefused', { service });
      case 404:
        return this.t('services.setupNotFound', { service });
      default:
        return this.t('services.setupFailed', {
          service,
          reason: reasonOf(err),
        });
    }
  }
}
