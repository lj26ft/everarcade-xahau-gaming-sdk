# Xahau Testnet implementation (experimental)

Network ID 21338 ONLY. Do not install this Hook on an existing wallet or mainnet.
The source is original C, compiled with Ubuntu Clang 18.1.3 and stripped to its Hook export.
The exact WASM was accepted by the Testnet node's hook_validate RPC (1608 worst-case instructions for the corrected WASM).
This is not an audit, and it does not establish world.evr interoperability.

## ABI

Only the Hook account itself can originate Invoke operations. Incoming Invoke from another account is refused. The deployment is a disposable operator-controlled prototype, not a trustless oracle. Other transactions besides Payment and Invoke are outside its policy; the account owner can uninstall the Hook. Do not treat it as custody or a hardened treasury.

Each Invoke Blob is fixed-length binary. Integers are unsigned big-endian 32-bit.

| Op | Blob bytes after opcode | Total |
|---|---|---:|
| 1 RNG | event ID (32), sides (4) | 37 |
| 2 Metadata | event ID (32), actual URIToken ID (32), revision (4), metadata SHA256 (32) | 101 |
| 3 Progression | event ID (32), token ID (32), revision (4), XP delta (4) | 73 |
| 4 Authorize reward | unique claim ID (32), destination account ID (20), amount in drops (4) | 57 |

Domain-prefixed SHA512Half state keys: 0 for events/claims, 1 for asset metadata, 2 for progression.
RNG invokes dice(sides) and preserves result as 5-byte record (opcode followed by value). The result is read only from validated metadata. Metadata versions and XP revisions must increment by one. A settled Payment must be native XAH, match the claim destination and amount, use InvoiceID=claim ID, and not specify payment paths or special flags. The Hook writes consumed status in the same transaction, not a separate payout callback.

The Hook registry links to a token ID but does **not** itself verify URIToken existence/ownership, and it does not perform a world.evr receipt verification. The Testnet harness mints a real token before registering metadata. Only a verified host/ownership adapter should be authorized in a future version. The Hook has a per-reward cap, not a global budget.

## Running tests

Offline package:
```sh
npm test
npm run demo -- /tmp/evidence.json
npm run verify -- /tmp/evidence.json
```

Testnet runner (requires curl, access to the official Xahau Testnet and a functioning faucet).
```sh
cd testnet
npm ci --ignore-scripts
node run.mjs --execute-testnet
```

The runner generates fresh disposable accounts internally, asks the official faucet for test XAH, checks network ID, quotes fees and caps the total. It never requests mainnet funds and does not print private keys. A local mode-0600 checkpoint under /tmp exists only for interrupted testnet resume and is removed after a successful run. Never share that private checkpoint. Only public-evidence.json may be published. If a transaction status is uncertain, look up its hash; do not blindly retry. Faucet quota applies. No paid services are used.

The self-contained offline model remains separate from this ABI. Bridging validated Xahau outcomes into pinned world.evr receipts and independent ledger trust are future integration work, not implemented by merely changing the mode field.

References: https://xahau.network/docs/features/faucet-and-explorer/ ; https://xahau.network/docs/features/http-websocket-apis/hook-validate/ ; https://xahau.network/docs/hooks/concepts/loops-and-guarding/ ; https://xahau.network/docs/hooks/functions/utilities/dice/

## Completed evidence

15/15 expected results matched. Testnet fee sum for the complete lifecycle: 3,941,626 test drops (3.941626 test XAH). The separate 12,500-drop reward was test XAH only. The final namespace and transcript verification are archived in testnet/evidence; no private account checkpoint retained after successful run. Earlier partial attempts are explicitly retained as such.
