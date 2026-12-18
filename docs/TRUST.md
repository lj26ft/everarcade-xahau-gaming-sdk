# Alpha.3 trust boundaries and adversarial verification

**Scope: offline fixture verification aligned to world.evr trust-boundary concepts, not native standards conformance.** Alpha.2 native Testnet C/WASM remains unchanged, including Hook hash 9CD7880688FE9A4EF3A0C61F1631662E95A0518364D9E70FE15011CF20EB9050. No additional network submissions.

| Boundary | Enforced in fixture profile | Native qualification still required |
|---|---|---|
| Package and identity | SHA-256 exact package bytes, externally pinned profile, owner/world/runtime commitment | Canonical package admission and host runtime pin verification |
| Authority | Distinct Ed25519 keys, signed purpose/audience, policy/epoch, request, world roots and ordering | Actual receipt/witness verification, role policy, historical key rotation/revocation and freshness |
| Effects | Scoped event identity, separate chain fixture signature, no dispatch, fail closed on duplicate actions/receipts/txs | Independent chain trust, finality, native world receipt binding and crash-safe reconciliation |
| Settlement | Exact recipient/amount/reward, caps and aggregate replay budget, duplicate claim refusal within journal | Durable globally scoped claim registry, treasury policy, independent chain finality/asset ownership |
| Evidence/replay | Explicit fixture mode, mandatory externally trusted adapter/world roots and sequence, no external effects | Independent operator replay and approved native commitments |

The profile accepts one world receipt per action. Runtime hash is a signed scope value, not proof of executing that runtime. Keys in the examples are publicly known test fixtures. No freshness claim is made. Do not expose unbounded untrusted inputs to the low-level API: transport byte limits, rate limits and authenticated owner-scoped storage remain platform responsibilities. JSON duplicate-member rejection must happen before parsing at a production wire boundary; the SDK operates on already parsed JSON-like values. Replay is still a simple in-memory algorithm with growing state; do not claim linear scalability. Receipt and profile codecs are local drafts, not world.evr canonical wire formats.

The native RPC extractor now rejects malformed ledger indexes, invalid scope, out-of-range RNG parameters and multiple executions of the pinned Hook, including ambiguous failed executions. Even genuine recorded Testnet data stays explicitly unverified as independent ledger proof. The exact Testnet transcript remains separately checkable via `node testnet/verify.mjs testnet/evidence/complete-testnet-run.json`.

## Adversarial testing

Run `npm test`, `npm run trust-demo` and the transcript check above. Tests exercise forged world and chain signatures, signer role collision, wrong package/owner/runtime/policy/epoch/network/Hook, altered before/after roots, duplicate receipts/actions/claims, aggregate budget, reordered/truncated journal, malformed RPC data, getters/cycles/noncanonical JSON, 256 deterministic signature mutations, and local WASM RNG/state-write failure, malformed blobs, partial-payment flags and cross-operation event reuse. This is developer-led adversarial testing, not an independent red-team audit.

## Optimization

Reuse parsed Ed25519 authority key and previous verified state root inside the replay loop, and reuse the checked request digest; external apply still recomputes its prior root. Original fixture roots are retained. Strict JSON checks intentionally reject ambiguous JS values. See BENCHMARK.json for one local before/after sample, not a production throughput guarantee. To reproduce against alpha.2, write its public src/index.mjs to a separate temporary .mjs and run `npm run benchmark -- /path/to/alpha2-index.mjs`.
