# Security and limitations

This is an offline alpha, not safe for economic use.

- The fixture Ed25519 key is public and deterministic. Anyone can manufacture a valid fixture signature. Fixture checks are useful for testing binding and refusal logic, not establishing blockchain truth.
- The simulated `validated`, `tesSUCCESS`, entropy, ledger and transaction identifiers are synthetic. No independent Xahau ledger verification, Hook execution, payment, mint, wallet or signing is implemented.
- Request world receipt is a hash only. No world.evr proof, identity binding or external authorization is checked. A caller may make an arbitrary mock request.
- State, config and the expected head need a trusted storage/transaction boundary. This prototype is single-threaded in-memory; no durable global claim registry, crash-safe concurrency, timestamp/freshness policy or finalized chain roll-forward handling. The example CLI's pinned configuration is fixture-only.
- A signed fixture is not fungible with real chain evidence. The SDK mode is hard-coded to offline and rejects other modes.
- Caps are per operation rather than aggregate economic budgets. No money should be entrusted to this code.
- Dynamic NFT transfers, revocation, real metadata storage, delegated oracle permissions, network IDs and actual chain finality are not implemented.
- Draft Invoke construction is for inspecting a possible encoding only. Addresses receive syntax checks, not full checksum validation; no fee, signing, network or submission support. Do not submit.
- Canonical encoding is local to this draft, not adopted world.evr consensus encoding. No cross-language conformance test performed.
- No third-party security audit. Report concerns before any real-chain deployment.

For a live implementation, enforce audited authorization, chain-side idempotency and finality, independent ledger validation, pinned protocol and Hook identity, explicit network separation, key management, rate limits, cost limits and separate deployment approval.
