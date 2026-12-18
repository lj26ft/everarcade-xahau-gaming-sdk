# Native Testnet evidence

install-run.json contains public transactions for funding, real URIToken mint, and validated Hook installation. This run stopped before native RNG submission because the client rejected a redundant self-Invoke Destination. The runner was corrected; this is partial evidence, not a complete pass.

No account seeds/private keys are stored in this repository. All transactions used isolated faucet-funded Testnet accounts. The signing keys were discarded on exit.

- vl-rejection-run.json: actual node rejected the first Blob encoding; source subsequently fixed for serialized VL prefix.
- rng-live-partial-run.json: corrected Hook installed, real native RNG (70/100), duplicate event and unauthorized operator refused, actual token metadata revision 1 committed; stopped due to RPC transport timeout.
- rng-live-namespace.json: subsequent validated namespace read confirms stored RNG and metadata state.

- registry-xp-state-snapshot.json: validated namespace read from the complete-run candidate, showing stored RNG, asset revision 2 and XP revision 1 / 25 XP.

- complete-testnet-run.json: 15 validated transaction outcomes, each matching expected result.
- final-namespace.json: validated final state, consumed claim, RNG 93, metadata revision 2, XP 25.
- transcript-verification.json: deterministic transcript consistency root, not official world.evr state root.
