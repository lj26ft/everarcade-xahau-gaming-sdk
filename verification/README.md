# Alpha.5 verification — read-only, no runtime or Hook changes

## Reproduce

Base SDK: Node 22+; 92 offline tests, no dependencies. Additional verifier: Node 24 and existing separately locked Testnet dependencies (run `npm --prefix testnet ci` only if needed), Python 3 standard library.

```sh
npm test
npm run test:verification
npm run verify:finality
npm run verify:history
PYTHONDONTWRITEBYTECODE=1 python verification/recheck-history.py
PYTHONDONTWRITEBYTECODE=1 python verification/reproduce.py
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=verification python -m unittest discover -s verification/test -v
node verification/inspect-outcomes.mjs
```

## Real validator quorum (2026-12-18)

Network policy: Xahau Testnet 21338. The four master public keys were taken from the documented Testnet configuration at https://xahau.network/docs/infrastructure/running-a-node/running-a-testnet-node/ (not from the vote response). A conservative 4-of-4 demonstration threshold was used. Manifests were retrieved read-only via the manifest RPC, signatures under master and signing keys independently checked; sequence 3 was observed for all four and explicitly pinned. Raw validation stream messages from wss://xahau-test.net include serialized data; reconstruct signed bytes using the VAL domain and verify secp256k1 signatures. Verify canonical serialization, distinct masters, full flag, exact ledger sequence/hash, signing time range, and expected externally pinned policy digest. The raw RPC master_key and validated fields are not trusted.

The four validators signed ledger 15038390, E1A0A69DD9346C539696DE793FC0569F14D3666FCD2DACB860FBDFBE0A68033A. Binary header independently hashes to that value; complete four-transaction SHAMap root matches the signed header. One transaction is explicitly identified and decoded. This is actual cryptographic consensus-attestation verification for this specific ledger under this static Testnet trust policy, not a claim of independently operating a full node. The key epoch pin was observed during capture; production requires approved validator-list publisher policy, independently managed manifest lifecycle/rotation/revocation, network isolation and freshness. Votes do not intrinsically authenticate a network label; trusted policy must scope the validator set to the correct network. The capture policy is not an authorization for real funds or all future ledgers.

Evidence includes raw validation messages, raw signed manifests, policy, signed header, full binary ledger and combined result. Reproduction pins the exact policy digest independently of loaded data.

## Historical gaming ledger and receipt verification

Five historical Testnet ledgers (15036547,15036572,15036583,15036608,15036614), 28 transaction+metadata pairs and their complete transaction roots reconstructed locally. Binary semantic decode verifies RNG 93/100, revision 2, XP+25, recipient balance +12,500 test drops, duplicate payout rejection. Alpha.5 adds a continuous 1,862-header parent-hash ancestry proof from the four-validator signed checkpoint 15038390 to 15036528. The verifier authenticates each SHA-512Half predecessor and exact adjacent sequence, then reconstructs all 15 historical transaction trees (82 binary pairs) and checks the original target IDs and all expected transaction result codes. RPC validated flags and earlier provider-reported pins are not the source of trust. A separate Python implementation independently checks ancestry and SHAMap inclusion against the pinned quorum anchor; signature verification is performed by the JS verifier. No historical votes were captured, but the later signed descendant cryptographically commits to the history. No retrospective world binding. The static validator manifest-policy limits above remain.

Public world.evr MMR: 9/9 root vectors, 24/24 original proofs up to 1024 receipts, concrete mutation refusal cases. Expected roots and proofs from public compiler commit dd367be3e1e34e3f0ac75a8313829107d7d2d42a, test-vectors/commitments/receipt-mmr-v1.json (Git blob 4b9d6782baeb445e051ef5752137a65ff1548d1a). The compact copy regenerates the reference generator's exact deterministic receipt data; verified against the original full file before compaction. Eight original negative vector descriptions have no concrete inputs; separately implemented negative cases. ASCII sorted JSON/integer codec only.

Separate native binary receipt checker implements fixed bincode byte hash and replay-boundary formulas for the known host profile. Positive fixture is synthetic; actual approved host byte-output and input-root evidence not yet available. Not a replacement for native replay or authority checking.

## World Factory admission boundary

`factory-gate.mjs` is a standalone read-only verifier for one RNG action. Deploying it requires an authenticated server-owned profile pin; the policy and pin must NOT be taken from a client. The independent world verifier must provide a signed attestation of an actual approved native replay, including exact package and binary hash, receipt digest, command/action, world/owner/job/authority scope. The gate then verifies the chain policy and signed finality proof, transaction inclusion, and the exact event Blob with the authorized operator, Hook and RNG draw. It returns evidence only; never dispatches effects. The present real quorum ledger is unrelated to a world action. No native approved replay attestation or matching world-bound chain transaction exists in this repo; positive joint acceptance is NOT_RUN. The gate refuses missing approval and arbitrary policy substitution. No browser/backend integration, durability, claim registry or economic action authorization.

No changes to existing runtime, Factory service or tested Hook. No new on-chain transactions or real funds. No release tag or production claims. Finality source protocol hash domains: https://xahau.network/docs/protocol-reference/data-types/ ; ledger header: https://xahau.network/docs/protocol-reference/ledger-data/ledger-header/ ; xahaud source SHAMapTxPlusMetaLeafNode, SHAMapInnerNode, LedgerHeader and Ledger implementation.

## Tests

92 original offline tests + 19 real-quorum and refusal tests + 18 historical ancestry and mutation tests (129 JS), 10 Python test groups plus independent Python ancestor/inclusion reconstruction. The 256 signature mutation exercise is within the original suite. No third-party audit.

## Alpha.6 native readiness

See [NATIVE-PREFLIGHT.md](NATIVE-PREFLIGHT.md). The 18 additional preflight tests bring the current JS suite to 147 tests (92 base, 55 verification); Python 10 groups remain unchanged. Actual replay and admission remain NOT_RUN.
