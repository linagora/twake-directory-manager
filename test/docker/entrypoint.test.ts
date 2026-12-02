/**
 * The image's entrypoint (docker/entrypoint.sh): the plugin list it composes
 * for one server, or for each server DM_INSTANCES names, and what it refuses.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect } from 'chai';

const ENTRYPOINT = join(__dirname, '..', '..', 'docker', 'entrypoint.sh');

/** The image's own parts, as the Dockerfile sets them */
const IMAGE = {
  DM_AUTH_PLUGINS: 'core/auth/openidconnect,core/auth/authzLinid1',
  DM_CONSOLE_PLUGINS:
    'core/static,/app/plugins/consoleRoot.mjs,/app/plugins/consoleSettings.mjs,core/configApi,core/ldap/groups',
  DM_EXTRA_PLUGINS: '',
  DM_ALLOW_ANONYMOUS: 'false',
};

interface Run {
  status: number | null;
  /** The DM_* variables the command was run with */
  env: Record<string, string>;
  stderr: string;
}

/** Runs the entrypoint with `env` alone (and PATH), the command printing its environment */
function run(env: Record<string, string>): Run {
  const result = spawnSync('sh', [ENTRYPOINT, 'env'], {
    env: { PATH: process.env.PATH ?? '/usr/bin:/bin', ...env },
    encoding: 'utf8',
  });
  const seen: Record<string, string> = {};
  for (const line of result.stdout.split('\n')) {
    const cut = line.indexOf('=');
    if (line.startsWith('DM_') && cut > 0)
      seen[line.substring(0, cut)] = line.substring(cut + 1);
  }
  return { status: result.status, env: seen, stderr: result.stderr };
}

describe('docker/entrypoint.sh', () => {
  describe('one server', () => {
    it('composes DM_PLUGINS from its three parts', () => {
      const { status, env } = run({
        ...IMAGE,
        DM_EXTRA_PLUGINS: 'core/twake/james',
      });
      expect(status).to.equal(0);
      expect(env.DM_PLUGINS).to.equal(
        `${IMAGE.DM_AUTH_PLUGINS},${IMAGE.DM_CONSOLE_PLUGINS},core/twake/james`
      );
      // Read by the entrypoint alone: a server would report each as unknown
      for (const part of [
        'DM_AUTH_PLUGINS',
        'DM_CONSOLE_PLUGINS',
        'DM_EXTRA_PLUGINS',
        'DM_ALLOW_ANONYMOUS',
      ])
        expect(env, part).not.to.have.property(part);
    });

    it('refuses to run without an authentication plugin', () => {
      const { status, stderr } = run({ ...IMAGE, DM_AUTH_PLUGINS: '' });
      expect(status).to.equal(1);
      expect(stderr).to.contain('DM_AUTH_PLUGINS is empty');
      expect(stderr).to.contain('DM_ALLOW_ANONYMOUS=true for a test instance');
    });

    it('runs without one when told to', () => {
      const { status, env } = run({
        ...IMAGE,
        DM_AUTH_PLUGINS: '',
        DM_ALLOW_ANONYMOUS: 'true',
      });
      expect(status).to.equal(0);
      expect(env.DM_PLUGINS).to.equal(IMAGE.DM_CONSOLE_PLUGINS);
    });

    it('takes DM_PLUGINS_OVERRIDE whole', () => {
      const { env } = run({ ...IMAGE, DM_PLUGINS_OVERRIDE: 'core/auth/token' });
      expect(env.DM_PLUGINS).to.equal('core/auth/token');
    });

    it('is one server with an empty DM_INSTANCES', () => {
      const { status, env } = run({ ...IMAGE, DM_INSTANCES: ' , ' });
      expect(status).to.equal(0);
      expect(env.DM_PLUGINS).to.match(/^core\/auth\/openidconnect,/);
    });
  });

  describe('several servers', () => {
    const API = {
      ...IMAGE,
      DM_INSTANCES: 'console,api',
      DM_INSTANCE_API_PORT: '8082',
      DM_INSTANCE_API_AUTH_PLUGINS: 'core/auth/hmac,core/auth/authzLinid1',
      DM_INSTANCE_API_CONSOLE: 'false',
    };

    it('gives each its list, the API one without the page', () => {
      const { status, env } = run({
        ...API,
        DM_EXTRA_PLUGINS: 'core/twake/james',
      });
      expect(status).to.equal(0);
      expect(env.DM_INSTANCE_CONSOLE_PLUGINS).to.equal(
        `${IMAGE.DM_AUTH_PLUGINS},${IMAGE.DM_CONSOLE_PLUGINS},core/twake/james`
      );
      expect(env.DM_INSTANCE_API_PLUGINS).to.equal(
        'core/auth/hmac,core/auth/authzLinid1,core/configApi,core/ldap/groups,core/twake/james'
      );
      // Each server has its own: a common one would serve none of them
      expect(env).not.to.have.property('DM_PLUGINS');
      // What only the entrypoint reads does not reach the servers
      expect(env).not.to.have.property('DM_INSTANCE_API_AUTH_PLUGINS');
      expect(env).not.to.have.property('DM_INSTANCE_API_CONSOLE');
      for (const part of [
        'DM_AUTH_PLUGINS',
        'DM_CONSOLE_PLUGINS',
        'DM_EXTRA_PLUGINS',
        'DM_ALLOW_ANONYMOUS',
      ])
        expect(env, part).not.to.have.property(part);
      expect(env.DM_INSTANCE_API_PORT).to.equal('8082');
    });

    it('takes a part set empty as empty, not as the common one', () => {
      const { env } = run({ ...API, DM_INSTANCE_API_CONSOLE_PLUGINS: '' });
      expect(env.DM_INSTANCE_API_PLUGINS).to.equal(
        'core/auth/hmac,core/auth/authzLinid1'
      );
    });

    it('refuses a server without an authentication plugin, naming it', () => {
      const { status, stderr } = run({
        ...API,
        DM_INSTANCE_API_AUTH_PLUGINS: '',
      });
      expect(status).to.equal(1);
      expect(stderr).to.contain(
        'instance api: DM_INSTANCE_API_AUTH_PLUGINS is empty'
      );
      // The way out lifts the refusal for that server, not for every one
      expect(stderr).to.contain(
        'DM_INSTANCE_API_ALLOW_ANONYMOUS=true for a test instance'
      );
    });

    it('refuses a server that inherits an empty common one', () => {
      const { status, stderr } = run({ ...API, DM_AUTH_PLUGINS: '' });
      expect(status).to.equal(1);
      expect(stderr).to.contain('instance console: DM_AUTH_PLUGINS is empty');
    });

    it('runs one without when that server is told to, and that one only', () => {
      const { status, env } = run({
        ...API,
        DM_INSTANCE_API_AUTH_PLUGINS: '',
        DM_INSTANCE_API_ALLOW_ANONYMOUS: 'true',
      });
      expect(status).to.equal(0);
      expect(env.DM_INSTANCE_API_PLUGINS).to.equal(
        'core/configApi,core/ldap/groups'
      );
    });

    it("takes a server's override whole", () => {
      const { env } = run({
        ...API,
        DM_INSTANCE_API_PLUGINS_OVERRIDE: 'core/auth/token,core/ldap/groups',
      });
      expect(env.DM_INSTANCE_API_PLUGINS).to.equal(
        'core/auth/token,core/ldap/groups'
      );
    });

    it('refuses a DM_INSTANCE_<NAME>_PLUGINS it would overwrite', () => {
      const { status, stderr } = run({
        ...API,
        DM_INSTANCE_API_PLUGINS: 'core/auth/token',
      });
      expect(status).to.equal(1);
      expect(stderr).to.contain('DM_INSTANCE_API_PLUGINS is composed here');
    });

    it('leaves a name ldap-rest refuses to ldap-rest, and runs nothing of it', () => {
      const dir = mkdtempSync(join(tmpdir(), 'entrypoint-'));
      const marker = join(dir, 'ran');
      try {
        const { status, env } = run({
          ...IMAGE,
          DM_INSTANCES: `console,x$(touch ${marker})`,
        });
        expect(status).to.equal(0);
        expect(env).to.have.property('DM_INSTANCE_CONSOLE_PLUGINS');
        expect(existsSync(marker)).to.equal(false);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
