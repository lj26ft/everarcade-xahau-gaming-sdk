# Community preview release checklist

## Evidence from this build
- No dependencies, no paid API, no blockchain/network calls.
- Tested locally under Node 24.24.0.
- Five-event fixture produced and replayed in a separate Node process.
- 30 tests passed; see TEST-RESULTS.txt.
- No existing runtime or Factory repository modified.
- Original source offered under Apache-2.0; owner should confirm branding/license before a public release.
- No live/testnet deployment, independent operator replay, world.evr standards conformance, Hook audit or real settlement claimed.

## Suggested announcement
Building on Xahau? Here's an offline developer preview of the EverArcade Xahau Gaming SDK. It demonstrates how verifiable randomness, token-linked character metadata, portable progression and reward evidence can be replayed in a deterministic adapter. No wallet or funds needed. Includes open source, tests and a proposed Hook integration contract. We're inviting Xahau builders to help turn the mock evidence providers into audited testnet adapters connected to world.evr and World Factory.

## Before a public GitHub release
- Owner confirms repository name and Apache-2.0 licensing.
- Keep the release tagged alpha and private npm package flag until registry release is separately authorized.
- Run commands against a fresh extraction, verify checksums, and publish the exact tested source.
- Do not market as a native RNG implementation, deployed game infrastructure, certified world.evr product or mainnet-ready settlement SDK.
