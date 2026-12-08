---
"@lerna-labs/hydra-sdk": patch
---

Document that `BLOCKFROST_API_KEY`, and the project ID argument of `getAdmin`, may be the full base URL of a Blockfrost-compatible endpoint such as Demeter, and cover both forms with tests. A value starting with `http://` or `https://` is used as the base URL as given, and a plain project ID still goes to blockfrost.io.
