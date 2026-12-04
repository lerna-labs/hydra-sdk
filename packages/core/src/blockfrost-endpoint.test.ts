import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Real Mesh BlockfrostProvider with its axios client replaced, so no request leaves the process.
const requests: { baseURL?: string; headers?: Record<string, string>; method: string; url: string }[] = [];

const utxoOutput = {
  address: 'addr_test1qz',
  amount: [{ unit: 'lovelace', quantity: '5000000' }],
  output_index: 0,
  data_hash: null,
  inline_datum: null,
  reference_script_hash: null,
};

beforeEach(() => {
  requests.length = 0;
  vi.spyOn(axios, 'create').mockImplementation((config) => {
    const record = (method: string, url: string) =>
      requests.push({ baseURL: config?.baseURL, headers: config?.headers as Record<string, string>, method, url });
    return {
      get: async (url: string) => {
        record('get', url);
        return { status: 200, data: { outputs: [utxoOutput] } };
      },
      post: async (url: string) => {
        record('post', url);
        return { status: 200, data: 'tx-hash' };
      },
    } as unknown as ReturnType<typeof axios.create>;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const BASE_URL = 'https://dmtr-key.cardano-preprod.blockfrost-m1.dmtr.host/api/v0';
const PROJECT_ID = 'preprod1234567890abcdef';

vi.mock('./hydra/hydra-websocket.js', () => ({
  // biome-ignore lint/complexity/useArrowFunction: must be constructable with `new`
  HydraWebSocket: function () {
    return {};
  },
}));
vi.mock('./hydra/hydra-http-client.js', () => ({
  // biome-ignore lint/complexity/useArrowFunction: must be constructable with `new`
  HydraHttpClient: function () {
    return { buildCommit: async () => 'raw-tx-hex' };
  },
}));

const { Wrangler } = await import('./wrangler.js');
const { getAdmin } = await import('./mesh/get-admin.js');

async function layer1Calls(key: string) {
  vi.stubEnv('BLOCKFROST_API_KEY', key);
  const w = new Wrangler('http://localhost:4001', 'ws://localhost:4001');
  // biome-ignore lint/complexity/useLiteralKeys: private method under test
  await w['doIncrementalCommit']({ utxos: [{ txHash: 'abc123', outputIndex: 0 }] });
}

describe('Blockfrost endpoint selection', () => {
  describe('Wrangler', () => {
    it('sends the UTxO lookup and the submit to the base URL when BLOCKFROST_API_KEY is one', async () => {
      await layer1Calls(BASE_URL);

      expect(requests.map((r) => [r.method, r.url])).toEqual([
        ['get', 'txs/abc123/utxos'],
        ['post', 'tx/submit'],
      ]);
      expect(requests.every((r) => r.baseURL === BASE_URL)).toBe(true);
    });

    it('sends both calls to blockfrost.io with the project id header for a plain project id', async () => {
      await layer1Calls(PROJECT_ID);

      expect(requests).toHaveLength(2);
      for (const r of requests) {
        expect(r.baseURL).toBe('https://cardano-preprod.blockfrost.io/api/v0');
        expect(r.headers).toEqual({ project_id: PROJECT_ID });
      }
    });
  });

  describe('getAdmin', () => {
    // MeshWallet is real; the admin key is a throwaway.
    const key = `5820${'11'.repeat(32)}`;

    async function walletRequests(blockfrostValue: string) {
      vi.stubEnv('HYDRA_ADMIN_CARDANO_PK', key);
      const wallet = await getAdmin(blockfrostValue);
      await wallet.getUtxos();
      await wallet.submitTx('84a0');
    }

    it('sends the UTxO query and the submit to the base URL', async () => {
      await walletRequests(BASE_URL);

      expect(requests).toHaveLength(2);
      expect(requests[0].method).toBe('get');
      expect(requests[0].url.startsWith('addresses/')).toBe(true);
      expect([requests[1].method, requests[1].url]).toEqual(['post', 'tx/submit']);
      expect(requests.every((r) => r.baseURL === BASE_URL)).toBe(true);
    });

    it('sends the UTxO query and the submit to blockfrost.io for a plain project id', async () => {
      await walletRequests(PROJECT_ID);

      expect(requests).toHaveLength(2);
      expect(requests[0].method).toBe('get');
      expect(requests[0].url.startsWith('addresses/')).toBe(true);
      expect([requests[1].method, requests[1].url]).toEqual(['post', 'tx/submit']);
      for (const r of requests) {
        expect(r.baseURL).toBe('https://cardano-preprod.blockfrost.io/api/v0');
        expect(r.headers).toEqual({ project_id: PROJECT_ID });
      }
    });
  });
});
