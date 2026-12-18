# Community preview release checklist

## Offline SDK and completed Native Testnet evidence
- The offline SDK has no dependencies, paid API or network calls; the separate native Testnet runner has one pinned direct signing/serialization dependency and makes Testnet-only calls.
- Tested locally under Node 24.24.0.
- Five-event fixture produced and replayed in a separate Node process.
- 92 tests passed; see TEST-RESULTS.txt.
- No existing runtime or Factory repository modified. Alpha.3 is offline hardening; no new Testnet transactions or native Hook changes.
- Original source offered under Apache-2.0; owner should confirm branding/license before a public release.
- Actual Testnet deployment and a test-token settlement are now evidenced. No mainnet deployment, independent operator replay, world.evr standards conformance, independent ledger proof or Hook audit claimed.

## Historical offline-preview announcement (not the current release announcement)
Building on Xahau? Here's an offline developer preview of the EverArcade Xahau Gaming SDK. It demonstrates how verifiable randomness, token-linked character metadata, portable progression and reward evidence can be replayed in a deterministic adapter. No wallet or funds needed. Includes open source, tests and a proposed Hook integration contract. We're inviting Xahau builders to help turn the mock evidence providers into audited testnet adapters connected to world.evr and World Factory.

## Before a public GitHub release
- Owner confirms repository name and Apache-2.0 licensing.
- Keep the release tagged alpha and private npm package flag until registry release is separately authorized.
- Run commands against a fresh extraction, verify checksums, and publish the exact tested source.
- Do not market as a native RNG implementation, deployed game infrastructure, certified world.evr product or mainnet-ready settlement SDK.

## Native Testnet development checkpoint

15/15 expected transaction outcomes matched on network 21338. Verified native RNG, real mint, metadata revisions, progression and single-use reward Payment, plus refused wrong amount/duplicate/operator/revision/cap cases. Checked final namespace and transcript consistency. This is not a formal release or world.evr conformance claim. Public repository may show this development checkpoint; formal release requires independent review and actual pinned host integration.
