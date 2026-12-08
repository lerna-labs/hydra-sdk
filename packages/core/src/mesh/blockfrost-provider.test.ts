import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBlockfrostProvider } from './blockfrost-provider.js';

// Real Mesh provider against a local stub server, so the header test fails if a Mesh upgrade
// renames the private axios field the factory writes to.
const seen: { method?: string; url?: string; projectId?: string | string[] }[] = [];
let server: Server;
let base: string;

beforeAll(async () => {
  server = createServer((req: IncomingMessage, res) => {
    seen.push({ method: req.method, url: req.url, projectId: req.headers.project_id });
    res.setHeader('content-type', 'application/json');
    res.end(req.url?.endsWith('/utxos') ? '[]' : '"tx-hash"');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((r) => server.close(() => r())));

beforeEach(() => {
  seen.length = 0;
  vi.stubEnv('BLOCKFROST_API_URL', '');
  vi.stubEnv('BLOCKFROST_API_KEY', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('createBlockfrostProvider with a URL', () => {
  it('sends project_id on a fetch, an evaluate and a submit', async () => {
    const provider = createBlockfrostProvider({ apiUrl: base, apiKey: 'secret-key' });

    await provider.fetchAddressUTxOs('addr_test1qz');
    await provider.evaluateTx('84a0').catch(() => undefined);
    await provider.submitTx('84a0').catch(() => undefined);

    expect(seen.map((r) => [r.method, r.url])).toEqual([
      ['GET', '/api/v0/addresses/addr_test1qz/utxos?page=1'],
      ['POST', '/api/v0/utils/txs/evaluate/utxos'],
      ['POST', '/api/v0/tx/submit'],
    ]);
    expect(seen.every((r) => r.projectId === 'secret-key')).toBe(true);
  });

  it('reads the URL and key from the environment', async () => {
    vi.stubEnv('BLOCKFROST_API_URL', base);
    vi.stubEnv('BLOCKFROST_API_KEY', 'env-key');

    await createBlockfrostProvider().fetchAddressUTxOs('addr_test1qz');

    expect(seen[0].projectId).toBe('env-key');
  });

  it('sends no header when there is no key', async () => {
    await createBlockfrostProvider({ apiUrl: base }).fetchAddressUTxOs('addr_test1qz');

    expect(seen).toHaveLength(1);
    expect(seen[0].projectId).toBeUndefined();
  });

  it('refuses a key that is a base URL, from options or the environment, and sends nothing', async () => {
    const urlKey = `${base}/api/v0`;
    expect(() => createBlockfrostProvider({ apiUrl: base, apiKey: urlKey })).toThrow(
      /BLOCKFROST_API_KEY.*BLOCKFROST_API_URL/,
    );
    expect(() => createBlockfrostProvider({ apiUrl: base, apiKey: ` HTTPS://x.example/k` })).toThrow();

    vi.stubEnv('BLOCKFROST_API_URL', base);
    vi.stubEnv('BLOCKFROST_API_KEY', urlKey);
    let message = '';
    try {
      createBlockfrostProvider();
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).not.toContain(base);
    expect(seen).toHaveLength(0);
  });

  const BF_KEY = `preprod${'a1'.repeat(16)}`;
  const KNOWN_KEYS: [string, string, string, string][] = [
    ['Blockfrost', BF_KEY, 'https://cardano-preprod.blockfrost.io', 'https://preprod.insight.iagon.com'],
    ['Iagon Insight', 'iagi_abc123', 'https://preprod.insight.iagon.com', 'https://cardano-preprod.blockfrost.io'],
    ['Nexus', 'nxs_abc123', 'https://nexus.gerowallet.io', 'https://preprod.insight.iagon.com'],
  ];

  it.each(KNOWN_KEYS)("refuses a %s key sent to another provider's host, with no request", (_n, key, _own, other) => {
    let message = '';
    try {
      createBlockfrostProvider({ apiUrl: other, apiKey: key });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/BLOCKFROST_API_KEY.*BLOCKFROST_API_URL/);
    expect(message).not.toContain(key);
    expect(message).not.toContain(other);
    expect(() => createBlockfrostProvider({ apiUrl: `${base}`, apiKey: key })).toThrow();
    expect(seen).toHaveLength(0);
  });

  it.each(KNOWN_KEYS)('allows a %s key against its own host', (_n, key, own) => {
    expect(() => createBlockfrostProvider({ apiUrl: own, apiKey: key })).not.toThrow();
  });

  it('lower-cases the scheme and host of the URL it is given', () => {
    const provider = createBlockfrostProvider({
      apiUrl: 'HTTPS://PREPROD.INSIGHT.IAGON.COM/api/v0/',
      apiKey: 'iagi_abc123',
    });
    const client = (provider as unknown as { _axiosInstance: { defaults: { baseURL?: string } } })._axiosInstance;

    expect(client.defaults.baseURL).toBe('https://preprod.insight.iagon.com/api/v0');
  });

  it.each([
    'preprod.insight.iagon.com',
    'ftp://preprod.insight.iagon.com',
    '//preprod.insight.iagon.com',
    'not a url',
  ])('refuses a URL that is not absolute http or https, with no request', (url) => {
    let message = '';
    try {
      createBlockfrostProvider({ apiUrl: url, apiKey: 'k' });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/BLOCKFROST_API_URL/);
    expect(message).not.toContain(url);
    expect(seen).toHaveLength(0);
  });

  it('allows a key of an unknown format against any host', async () => {
    await createBlockfrostProvider({ apiUrl: base, apiKey: 'some-new-provider-key' }).fetchAddressUTxOs('addr_test1qz');

    expect(seen[0].projectId).toBe('some-new-provider-key');
  });

  it.each([
    ['no suffix', ''],
    ['the suffix', '/api/v0'],
    ['a trailing slash', '/'],
    ['the suffix and a trailing slash', '/api/v0/'],
  ])('normalises a URL with %s to a single /api/v0', async (_name, suffix) => {
    await createBlockfrostProvider({ apiUrl: `${base}${suffix}`, apiKey: 'k' }).fetchAddressUTxOs('addr_test1qz');

    expect(seen[0].url?.startsWith('/api/v0/addresses/addr_test1qz/utxos')).toBe(true);
  });
});

describe('createBlockfrostProvider with no URL', () => {
  it('uses the project id form, which is routed to blockfrost.io', () => {
    const provider = createBlockfrostProvider({ apiKey: 'preprod1234567890abcdef' });
    const axiosInstance = (provider as unknown as { _axiosInstance: { defaults: { baseURL?: string } } })
      ._axiosInstance;

    expect(axiosInstance.defaults.baseURL).toBe('https://cardano-preprod.blockfrost.io/api/v0');
  });

  it('uses a base URL in the key as given, with no header', async () => {
    await createBlockfrostProvider({ apiKey: `${base}/api/v0` }).fetchAddressUTxOs('addr_test1qz');

    expect(seen[0].url?.startsWith('/api/v0/addresses/')).toBe(true);
    expect(seen[0].projectId).toBeUndefined();
  });

  it('throws naming both variables when neither is set', () => {
    expect(() => createBlockfrostProvider()).toThrow(/BLOCKFROST_API_KEY.*BLOCKFROST_API_URL/);
  });
});
