---
"@lerna-labs/hydra-sdk": minor
---

Add `createBlockfrostProvider`, and an optional `BLOCKFROST_API_URL` read by `Wrangler`. When it is set, layer 1 calls go to that URL, with or without `/api/v0`, carrying `BLOCKFROST_API_KEY` in the `project_id` header, as Iagon Insight requires. `getAdmin` takes the URL as an optional second argument. With the URL unset, both current forms of `BLOCKFROST_API_KEY` behave as before. When `BLOCKFROST_API_URL` is set, a `BLOCKFROST_API_KEY` that is itself a base URL is refused with an error, so a key carried in one host is never sent to another. A key in a known provider's format (Blockfrost, Iagon Insight or Nexus) is sent only to that provider's own host and is refused for any other `BLOCKFROST_API_URL`; a key of any other format is allowed to any host.
