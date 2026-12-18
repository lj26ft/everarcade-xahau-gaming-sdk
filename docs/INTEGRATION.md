# Proposed world.evr / World Factory boundary

Status: **DRAFT — not a ratified standard or tested integration.**

This package is intentionally separate from the governed runtime. It follows the public compiler's settlement-boundary principle: gameplay and transient state stay inside the world, external ownership and settlement are separate. It does not import private repositories or reproduce unreleased runtime internals.

## Four proposed capability names (not official module IDs)

- `xahau.rng.v0`: draw evidence.
- `xahau.asset.v0`: URIToken ownership plus versioned metadata digest.
- `xahau.progression.v0`: authorized character delta.
- `xahau.settlement.v0`: unique reward intent and finalized delivery evidence.

A Factory plugin should pin: package hash, network identifier and genesis identity, chain policy version, issuer/treasury, exact Hook hashes/accounts, external evidence verifier version, world receipt verifier, per-operation caps, fee cap, metadata codec, finality policy, and adapter version. The current config is a reduced mock of this profile. It must not be mistaken for a release manifest. No runtime writes or production provisioning are performed here.

## Prototype wire contract

All requests bind draft protocol version, mode, world, package, config hash, previous adapter root, sequence, operation, player, unique event ID, opaque world receipt commitment and operation payload. Canonical encoding uses sorted object keys, JSON-safe integers and explicit domain-separated SHA-256. This is a draft codec, not JCS or a world.evr wire format. Simulated authority signs canonical evidence using Ed25519. Each operation checks the signed request digest, successful fixture status, transaction uniqueness and outcome-specific fields; replay checks the receipt and derives the next adapter root.

The stateless API expects trusted local state obtained from genesis or verified replay. It is not a concurrent database. Use a single-writer transaction and durable append-only journal in a host integration; do not expose applyEvidence directly to untrusted callers. Pin an expected checkpoint separately to detect truncation. The included CLI checks internal consistency and a locally pinned demo config and checkpoint; generic replay requires an independently supplied expected head for completeness.

## Xahau adapter work for Andy / community

### RNG Hook
1. Authorize originator and world request before a draw. Commit to the request, sides, world, player and event; reject duplicate IDs even across restarts. Use a scoped namespace.
2. Use Xahau `dice(sides)` for unbiased integer draws or `util_random` for bytes. Fail closed on errors, including insufficient entropy; commit a no-reroll policy and a bounded retry policy before the draw.
3. Store the request digest and outcome and expose them in Hook execution metadata or authenticated state. Never use open-ledger simulation as final evidence. Record the exact validated transaction, ledger identity, Hook account/hash and execution index, and RNG metadata.
4. Verify the result independently against validated ledger evidence and the pinned deployed Hook; pass exactly the recorded outcome into a world event. Do not trust a provider's boolean or a client-provided number.

### Assets
Use native URITokens for persistent identity and ownership. Mutable game attributes belong in a separately versioned on-chain registry or authenticated metadata commitment; do not assume that the token URI can be changed. Verify issuer, token ID, current owner, prior metadata digest and revision. Specify transfers, revocation and reissue policy before enabling cross-world imports. Current mock rejects owner changes.

### Progression
The world verifier authorizes specific deltas against the world receipt and binds owner, asset ID, version and authority. A registry or authorized oracle commits each update. Destination worlds choose how to interpret portable progression; never blindly import another world's power levels. Prevent stale owner, duplicate request, revision conflict, unauthorized signer and forged progression proofs.

### Settlement
World produces an authorized reward intent; chain-side treasury enforces unique claim ID, proof/authority scope, destination, asset, amount and budget. Claim IDs must be durable on the settlement authority, including across worlds/hosts where applicable. For emitted payments check the **final emitted transaction**, not merely successful parent Invoke. Handle retry, failure, atomicity, insufficient reserve and confirmations separately. Never release funds based on a mock receipt.

## Integration sequence

1. Compare this draft with the pinned world.evr standards and Factory module manifest; agree actual capability IDs and codec.
2. Define a world receipt input validator using the supported read-only host/verifier API. Refuse mismatched package, wrong authority, altered receipt and cross-world input. No changes to Dane's runtime.
3. Implement and audit Hooks, compile and run `hook_validate`, pin hashes and test on disposable Xahau Testnet with explicit authorization. Use an external verifier with independent ledger trust. Add immutable chain-evidence fixtures.
4. Test complete Factory package -> verified world action -> chain transaction -> finalized evidence -> repeat world replay -> same world roots, with no second chain action. Test failed/duplicate/foreign claims.
5. Publish only after second-party reproduction. Mainnet requires separate security review, budgets and approval.

## Public references

- https://github.com/lj26ft/everarcade-compiler/blob/main/docs/runtime/settlement_boundary.md
- https://github.com/Handy4ndy/XahauHooks101 (reference library; no code imported)
- https://xahau.network/docs/features/amendments/
- https://xahau.network/docs/hooks/functions/utilities/dice/
- https://xahau.network/docs/hooks/functions/utilities/util_random/
- https://xahau.network/docs/hooks/concepts/execution-metadata/
- https://xahau.network/docs/features/network-features/uritoken/
- https://xahau.network/docs/protocol-reference/transactions/transaction-types/remit/
- https://xahau.network/docs/protocol-reference/transactions/transaction-types/invoke/
