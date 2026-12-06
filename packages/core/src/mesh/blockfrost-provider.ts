import { BlockfrostProvider } from '@meshsdk/core';

/** Explicit values for {@link createBlockfrostProvider}; each falls back to its environment variable when omitted. */
export interface BlockfrostProviderOptions {
  /** Base URL of a Blockfrost-compatible API, with or without `/api/v0`. Defaults to `BLOCKFROST_API_URL`. */
  apiUrl?: string;
  /** Project ID, or the key sent in the `project_id` header when a URL is set. Defaults to `BLOCKFROST_API_KEY`. */
  apiKey?: string;
}

/** Key formats that belong to one provider, and the hosts that provider serves from. A key matching none is allowed anywhere. */
const KNOWN_KEY_FORMATS: { provider: string; key: RegExp; host: RegExp }[] = [
  { provider: 'Blockfrost', key: /^(mainnet|preprod|preview)[0-9A-Za-z]{32}$/, host: /^(.+\.)?blockfrost\.io$/ },
  { provider: 'Iagon Insight', key: /^iagi_/, host: /^(.+\.)?insight\.iagon\.com$/ },
  { provider: 'Nexus', key: /^nxs_/, host: /^nexus\.gerowallet\.io$/ },
];

/** Throw when the key's format belongs to a known provider and the URL's host is not that provider's. */
function assertKeyMatchesHost(apiKey: string, apiUrl: string): void {
  const entry = KNOWN_KEY_FORMATS.find((e) => e.key.test(apiKey.trim()));
  if (!entry) return;
  let hostname: string;
  try {
    hostname = new URL(apiUrl.trim()).hostname.toLowerCase();
  } catch {
    return;
  }
  if (!entry.host.test(hostname)) {
    throw new Error(
      `BLOCKFROST_API_KEY has the format of a ${entry.provider} key, but the host of BLOCKFROST_API_URL is not ${entry.provider}'s; refusing to send the key there`,
    );
  }
}

/** Strip trailing slashes and any `/api/v0`, then append exactly one `/api/v0`. */
function normalizeApiUrl(url: string): string {
  let base = url.trim();
  while (base.endsWith('/')) base = base.slice(0, -1);
  if (base.endsWith('/api/v0')) base = base.slice(0, -'/api/v0'.length);
  return `${base}/api/v0`;
}

/**
 * Build the Mesh `BlockfrostProvider` for layer 1 queries and submits.
 *
 * - URL set (`apiUrl` or `BLOCKFROST_API_URL`): requests go to that URL, normalised to end in `/api/v0`,
 *   with a `project_id` header when a key is set. A URL with no key is allowed.
 * - URL unset: `new BlockfrostProvider(apiKey)`, where the key is a project ID or a full base URL sent as given.
 * - URL set and the key itself a base URL: throws, so a key carried in a host is never sent to another host.
 * - URL set and the key in a known provider's format (Blockfrost, Iagon Insight, Nexus) but the URL on another host: throws.
 * - Neither set: throws, naming both variables.
 */
export function createBlockfrostProvider(options: BlockfrostProviderOptions = {}): BlockfrostProvider {
  const apiUrl = options.apiUrl || process.env.BLOCKFROST_API_URL;
  const apiKey = options.apiKey || process.env.BLOCKFROST_API_KEY;

  if (!apiUrl) {
    if (!apiKey) {
      throw new Error('Missing required environment variable: BLOCKFROST_API_KEY (or BLOCKFROST_API_URL)');
    }
    return new BlockfrostProvider(apiKey);
  }

  if (apiKey && /^https?:\/\//i.test(apiKey.trim())) {
    throw new Error(
      'BLOCKFROST_API_KEY must hold only the key when BLOCKFROST_API_URL is set, not a base URL (it would be sent to that host as the project_id header)',
    );
  }

  if (apiKey) assertKeyMatchesHost(apiKey, apiUrl);

  const provider = new BlockfrostProvider(normalizeApiUrl(apiUrl));
  if (apiKey) {
    // Mesh 1.9.1 (@meshsdk/provider 1.9.0-beta.101) builds a URL-based client with no headers and keeps it
    // in the private `_axiosInstance`; every request goes through it. Re-check this on a Mesh upgrade.
    const client = (
      provider as unknown as { _axiosInstance: { defaults: { headers: { common: Record<string, string> } } } }
    )._axiosInstance;
    client.defaults.headers.common.project_id = apiKey;
  }
  return provider;
}
