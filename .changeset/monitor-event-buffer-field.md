---
"@lerna-labs/hydra-sdk": patch
---

Fix `HydraMonitor` throwing `TypeError: this._events.push is not a function` on the next message after its last event listener was removed, including the temporary listeners added by `waitForStatus` and the message waits. The recent-message buffer no longer shares a field name with the event emitter's listener table, so `recentEvents` keeps its contents.
