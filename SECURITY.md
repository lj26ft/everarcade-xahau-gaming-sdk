# Security and limitations

This development candidate is not safe for economic use. The following original offline alpha caveats apply to the mock adapter. A separate native Testnet-only Hook and runner are now included; see docs/TESTNET.md.

- The fixture Ed25519 key is public and deterministic. Anyone can manufacture a valid fixture signature. Fixture checks are useful for testing binding and refusal logic, not establishing blockchain truth.
- The simulated `validated`, `tesSUCCESS`, entropy, ledger and transaction identifiers are synthetic. The mock adapter implements none of these. The separate native Testnet runner does perform Hook installation, minting, payment and signing with disposable test accounts; it does not independently verify ledger consensus.
- Request world receipt is a hash only. No world.evr proof, identity binding or external authorization is checked. A caller may make an arbitrary low-level mock request. The optional alpha.3 trust profile adds signed fixture world claims and strict pin/root checks; it does not validate native world receipts.
- State, config and the expected head need a trusted storage/transaction boundary. This prototype is single-threaded in-memory; no durable global claim registry, crash-safe concurrency, timestamp/freshness policy or finalized chain roll-forward handling. The example CLI's pinned configuration is fixture-only.
- A signed fixture is not fungible with real chain evidence. The SDK mode is hard-coded to offline and rejects other modes.
- Low-level caps are per operation; the optional fixture profile adds an aggregate per-replay budget, not a durable treasury limit. No money should be entrusted to this code.
- Dynamic NFT transfers, revocation, real metadata storage, delegated oracle permissions, network IDs and actual chain finality are not implemented.
- Draft Invoke construction is for inspecting a possible encoding only. Addresses receive syntax checks, not full checksum validation; no fee, signing, network or submission support. Do not submit.
- Canonical encoding is local to this draft, not adopted world.evr consensus encoding. No cross-language conformance test performed.
- No third-party security audit. Report concerns before any real-chain deployment.

For a live implementation, enforce audited authorization, chain-side idempotency and finality, independent ledger validation, pinned protocol and Hook identity, explicit network separation, key management, rate limits, cost limits and separate deployment approval.

## Native Hook limitations
Operator-account authorization is not a world.evr proof or trustless oracle. The account owner can replace the Hook or bypass its narrow Payment policy via other transaction types; no production treasury guarantees. Token-linked state is not an on-chain check of token ownership, and updates are not portable by default. The tested chain-side claim checks are single-account and single-namespace. No mainnet deployment or audit. Never reuse the disposable test accounts or their keys.

Alpha.3 trust boundaries, tests and unresolved risks are documented in [docs/TRUST.md](docs/TRUST.md). The native C and WASM are unchanged.

Alpha.5: real Testnet validator signature quorum and historical gaming transaction inclusion via authenticated parent-hash ancestry are verified under a pinned static demonstration policy; no direct archived historical votes, native world execution or production authorization. Trust policy must be independently managed, including validator revocation/rotation, network separation and freshness. Factory gate is opt-in and read-only. See verification/README.md.

Alpha.6 adds a read-only input preflight. Caller-supplied pins are not an authentication mechanism; the operator must obtain them from approved independent authority. Snapshot verification does not extract archives, resolve symlinks, protect mutable paths or execute a command. A matching card is not an attestation of native replay or authorization to submit funds.
