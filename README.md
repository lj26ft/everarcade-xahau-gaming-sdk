# EverArcade × Xahau Gaming SDK
**v0.1.0-alpha.6 development candidate · native Testnet Hook + offline SDK**

An original, dependency-free JavaScript evidence adapter for game developers who want to connect Xahau's native randomness, URIToken ownership, versioned character attributes and reward settlement to replayable worlds.

**Development candidate, not a production wallet, certified world.evr module or independent ledger verifier.** The offline SDK uses simulated evidence. The separate native Hook and testnet runner executed a real Testnet lifecycle; only the testnet runner signs and submits transactions, explicitly restricted to network 21338. Never use mock credentials or evidence in production.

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
| Randomness | Signed simulated draw, range and entropy threshold checks | Native RNG passed on Testnet; external ledger/world verification pending |
| Dynamic assets | Token-linked owner, issuer, metadata digest, monotonic revision | Real URIToken and versioned state registry passed on Testnet; live ownership proof pending |
| Progression | Owner-bound XP deltas, caps and monotonic revisions | Operator-authorized XP and cap passed on Testnet; world proof verifier pending |
| Settlement | Exact recipient/treasury/amount, reward and transaction deduplication | Matched payout and duplicate refusal passed on Testnet; production treasury audit pending |
| Replay | Scope binding, canonical hashes, signatures, ordered state roots | world.evr receipt bridge and conformance run required |

## Architecture

World Factory creates a package and configures a chain-neutral capability profile. A world runtime emits an authorized action receipt; an external adapter requests and verifies chain effects. The resulting evidence is consumed as a fixed input. Replays never contact a network or request new randomness.

The SDK produces its own **draft adapter receipts**, not official world.evr receipts. The original low-level adapter takes an opaque `worldReceipt` commitment. The new fixture-only trust profile verifies a separate signed world-action claim; it does not validate native world.evr receipt semantics. The live bridge must validate it against a pinned world, rules and authorized witness before issuing any chain operation.

See [integration plan](docs/INTEGRATION.md), [security boundaries](SECURITY.md), [tests](docs/TEST-RESULTS.txt), and [release checklist](docs/RELEASE.md).

## Hardened offline trust profile (alpha.3)

`npm run trust-demo` exercises separately signed world-action and chain-fixture claims, pinned package bytes, runtime digest, world/owner, authority policy/epoch, purpose/audience, prior/result world roots, adapter receipt chain, aggregate action/reward budget and mandatory trusted checkpoint. It has no dispatch, network, keys for real funds or native mode. **The host must supply the trusted profile and head independently; the fixture keys are intentionally public.** See [trust boundaries and red-team results](docs/TRUST.md).

`npm run benchmark` measures replay of 100 events; an optional prior SDK index module path enables before/after comparison. Earlier fixture roots and unchanged native Hook evidence remain reproducible.

## License and contribution

Apache-2.0; original implementation, no third-party Hooks copied. Preview package is marked private to prevent accidental registry publishing. Contributions welcome via review of the proposed interfaces, test vectors and actual Hook behavior. No claim of contribution, approval or endorsement by Handy Andy or Xahau.

## Experimental native Hook / Testnet work

A separate C Hook and explicitly testnet-only runner are in `hooks/` and `testnet/`. See [Testnet ABI and run instructions](docs/TESTNET.md). This is a development branch of work, not an audited or release-ready integration. The offline suite still runs without third-party dependencies; the Testnet runner uses a separately locked Xahau client package for transaction serialization and signing. No credentials are published.

### Native SDK usage (unsigned)

`src/testnet-wire.mjs` derives a domain-separated event commitment from a world ID, package hash, world-receipt hash and action, and encodes the native Hook ABI. The result is an unsigned Testnet Invoke. This does not verify the world receipt or authorize a blockchain transaction. The supplied native RNG extractor labels RPC-derived results UNVERIFIED_RPC_CANDIDATE until an outside ledger and world authority verifier is implemented.

The chain test harness demonstrates the actual operator-authorized Hook separately from the simulated replay SDK. These two profiles intentionally cannot be relabeled as each other.

## Native Testnet result

**15/15 expected transaction outcomes matched** on network 21338. The exact tested Hook is in hooks/game.wasm. Actual RNG: 93/100; real URIToken minted, metadata revision 2, XP revision 1 with 25 XP, payout 12,500 test drops, replayed claim refused. The final validated namespace confirms those records and consumed claim. See testnet/evidence/complete-testnet-run.json and testnet/evidence/final-namespace.json. The transcript consistency verifier passes. No mainnet use or actual world.evr host conformance is claimed. See the independent consensus-ancestry evidence below. No formal public release tag yet.


## Alpha.5: independently verified Testnet consensus ancestry

The read-only verifier in [verification/](verification/) verifies raw validator signatures and master/signing-key manifests, reconstructs the signed ledger header and complete transaction+metadata SHAMap, and refuses unsupported or untrusted proofs. An actual Testnet ledger, 15038390, has four matching full validation votes from the four documented Testnet validators; the independent local checker verifies every signature and transaction root. This is proof relative to the pinned static Testnet trust policy, not a mainnet production trust policy.

The historical 15-case gaming transcript is checked by walking 1,862 consecutive parent-hash commitments from that signed checkpoint to ledger 15036528 and verifying complete transaction+metadata trees for all 15 target ledgers (82 pairs). This proves historical inclusion and ancestry relative to the later pinned signed quorum, not direct capture of the original validator votes or a production validator lifecycle policy. Native approved host replay and end-to-end Factory action binding remain NOT_RUN. The new read-only Factory RNG admission gate requires an authorized independent native replay attestation, exact action/package/receipt and verifier policy pins, and finalized chain evidence for the exact bound transaction. No submission or integration into the live Factory.

See [verification/README.md](verification/README.md) for commands, evidence, and trust limits.

## Alpha.6: native replay readiness (read-only)

The SDK now validates an independently pinned, scoped replay card and Factory policy against exact host, package, receipt and regular-file snapshot bytes, RNG action and independent verifier key. A successful preflight is not native execution or Factory admission. 18 new synthetic preflight cases pass; the approved host artifact and actual job evidence remain unavailable. No native replay or live Factory admission occurred. See [native preflight](verification/NATIVE-PREFLIGHT.md).
