---
"@lerna-labs/hydra-sdk": patch
---

Set `utxoCostPerByte` and both `executionUnitPrices` values to 0 in the preprod head ledger parameters, matching the mainnet and offline configs, so outputs inside the head carry no minimum ada and a transaction that burns a token held in a token-only output is value-conserved. The preprod end-to-end guide now states this requirement.
