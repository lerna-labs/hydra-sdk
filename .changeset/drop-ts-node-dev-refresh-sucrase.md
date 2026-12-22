---
---

Remove the unused ts-node-dev development dependency and refresh the lockfile so sucrase resolves to 3.35.1, which takes glob 10.5.0 and glob 7.2.3 out of the tree and clears GHSA-3g3m-2fjr-6pw4 and GHSA-c6wh-w8c3-cv3g. The brace-expansion@1 override is dropped because no package requests that line any more. No published package contents change.
