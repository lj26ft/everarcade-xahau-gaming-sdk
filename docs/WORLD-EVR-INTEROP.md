# Engine-neutral interoperability preview (alpha.5 + sidecar)

This additive development branch introduces a provisional envelope and event history **outside** the governed world.evr runtime. No ratified wire format, native host execution, formal conformance, independent scientific validity, or production admission is claimed. Core standard documents are pinned at d5079097046815c5cdba3311e6b91dad774b35fa; both profile lists are separately derived 14-module dependency closures, not claims that those modules are implemented. No Xahau Hook, native verifier, ledger code, key policy or production Factory behavior changes.

## First game integration (no install, Node 22+)

```sh
npm test
npm run demo:portable -- /tmp/evr-recorded-game
node interop/portable.mjs /tmp/evr-recorded-game <externally-pinned-manifest-sha256>
```

Use the returned manifest and history pin only when the producer and distribution channel are trusted. The demonstration is a deliberately tiny synthetic scoring workload; bring your own engine and record authoritative input, state after each action, and the final result. The sidecar applies no world actions itself. Persist and authenticate the final head outside the bundle.

```js
import {gameRecord, inspectRecordedGame} from '@everarcade/xahau-world-sdk/world-evr';
// gameRecord(worldId, initialState, [{id,input,after}, ...])
// inspectRecordedGame({directory,manifestPin,headPin,transition})
```

A caller-supplied deterministic transition can recompute the recorded state. Without it the result is RECORDED_HISTORY_ONLY, never native replay. The caller is responsible for pinning the actual rules implementation and interpreting their scientific/game semantics; a matching log is not proof that the engine operated honestly. An existing game need not use Xahau, assets, or payments to use this envelope.

## Common encoding

Manifest JSON is UTF-8/ASCII canonical byte encoding, no trailing newline, sorted object keys, only printable ASCII strings, safe integer numbers, booleans/null, arrays and plain objects. Floats, negative zero, duplicate keys, noncanonical wire bytes and unsupported profiles are refused. Numeric research data and arbitrary game assets are opaque artifacts; the ASCII restriction applies only to SDK metadata and event records. SHA-256 is over original bytes. A portable bundle is a directory with exactly manifest.json plus declared regular files, no links, no extras and no ambiguous paths. Maximum per artifact 64 MiB, 256 MiB aggregate, 4096 artifacts. This is a bounded proof-of-concept, not an implementation for huge datasets. Verify only stable local directories; concurrent filesystem mutation by another actor is outside scope. External manifest pin must come independently of the untrusted bundle. No authenticity is obtained merely by replacing both bundle and pin. Integrity is not proof of execution, correctness or origin.

Game history uses domain-separated hashes, contiguous ordered records, stable unique IDs, initial state and final head. The native RNG bridge checks exact scope of the recorded action, receipt hash and native package hash, then delegates to the **unchanged** existing Factory gate when the optional Testnet verification dependencies are installed. It still requires independent signed native replay attestation, exact approved native package/host and verified chain finality. It never signs or submits. Portable manifest digest is NOT native package digest; no fixture can satisfy native trust by relabeling. Positive native gate execution remains NOT_RUN in this update. Existing alpha.5 historical consensus evidence is unmodified, not rerun here.

## Research interoperability

The same manifest is supported by a separate Python Research SDK prototype. Existing scientific code runs in a disposable copy only on explicit trusted-code opt-in and exact interpreter match. Research data remains opaque bytes; local stdout and declared result artifacts are verified. Scientific inference, GPU tolerances, HPC, Jupyter, signed authority, native host replay and outside-operator qualification remain future work. No HotPocket access is required for the local envelope. This branch adds no runtime hooks.

## Test scope

Node 24.24.0, existing alpha.5 test suite 92/92 + 21 new = 113/113. Existing verification/ historical quorum tests not rerun (separate dependency environment). No network access, signing, new transactions or spend during tests.
