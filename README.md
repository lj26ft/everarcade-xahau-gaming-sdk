# EverArcade × Xahau Gaming SDK
**v0.1.0-alpha.1 · offline community developer preview**

An original, dependency-free JavaScript evidence adapter for game developers who want to connect Xahau's native randomness, URIToken ownership, versioned character attributes and reward settlement to replayable worlds.

**This is not a deployed Xahau contract, production wallet, certified world.evr module, or live ledger verifier.** All evidence in this release is simulated, including signatures and transaction IDs. Nothing signs or submits blockchain transactions. Do not use any fixture credentials, addresses or roots as production evidence.

## Start here

Node.js 22+ (tested with Node 24.24.0); no installation or network needed.

```sh
npm test
npm run demo -- evidence.json
npm run verify -- evidence.json
```

The demo runs five events: a deterministic mock random draw, creation of a character asset, 25 XP progression, asset metadata revision 2, and a simulated reward of 12,500 drops. The verifier replays the evidence with its locally pinned fixture configuration, not configuration supplied by the untrusted file, and checks the pinned demo checkpoint.

## Developer API

```js
import { genesis, request, applyEvidence, replay, digest } from './src/index.mjs';
import { fixturePublicKey, simulate } from './src/sandbox.mjs';

const config = {
  world: 'my.world', packageHash: digest('demo', 'package-v1'),
  authorityPublicKey: fixturePublicKey,
  maxRewardDrops: 10000, maxXpDelta: 100,
  treasury: 'fixture-treasury', issuer: 'fixture-issuer'
};
const initial = genesis(config);
const req = request(config, initial, {
  kind: 'rng', player: 'fixture-player',
  eventId: 'draw-1', worldReceipt: digest('mock-world-receipt', 'draw-1'),
  payload: { sides: 20 }
});
const signed = simulate(req, config);
const next = applyEvidence(config, initial, req, signed);
const log = [{ request: req, signed, receipt: next.receipt }];
console.log(replay(config, log).root === next.receipt.after); // true
```

Use `examples/scenario.mjs` for all four operation types.

| Capability | Offline implementation | Live status |
|---|---|---|
| Randomness | Signed simulated draw, range and entropy threshold checks | Hook and verified ledger evidence required |
| Dynamic assets | Token-linked owner, issuer, metadata digest, monotonic revision | URIToken and state registry adapter required |
| Progression | Owner-bound XP deltas, caps and monotonic revisions | Authorized oracle/Hook or world proof verifier required |
| Settlement | Exact recipient/treasury/amount, reward and transaction deduplication | Separate audited treasury Hook and final payout proof required |
| Replay | Scope binding, canonical hashes, signatures, ordered state roots | world.evr receipt bridge and conformance run required |

## Architecture

World Factory creates a package and configures a chain-neutral capability profile. A world runtime emits an authorized action receipt; an external adapter requests and verifies chain effects. The resulting evidence is consumed as a fixed input. Replays never contact a network or request new randomness.

The SDK produces its own **draft adapter receipts**, not official world.evr receipts. The supplied `worldReceipt` is an opaque commitment and is not verified in this alpha. The live bridge must validate it against a pinned world, rules and authorized witness before issuing any chain operation.

See [integration plan](docs/INTEGRATION.md), [security boundaries](SECURITY.md), [tests](docs/TEST-RESULTS.txt), and [release checklist](docs/RELEASE.md).

## License and contribution

Apache-2.0; original implementation, no third-party Hooks copied. Preview package is marked private to prevent accidental registry publishing. Contributions welcome via review of the proposed interfaces, test vectors and actual Hook behavior. No claim of contribution, approval or endorsement by Handy Andy or Xahau.

## Experimental native Hook / Testnet work

A separate C Hook and explicitly testnet-only runner are in `hooks/` and `testnet/`. See [Testnet ABI and run instructions](docs/TESTNET.md). This is a development branch of work, not an audited or release-ready integration. The offline suite still runs without third-party dependencies; the Testnet runner uses a separately locked Xahau client package for transaction serialization and signing. No credentials are published.
