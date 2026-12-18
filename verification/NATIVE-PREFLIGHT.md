# Native replay and World Factory: read-only preflight
Status: synthetic preflight PASS; approved native replay NOT_RUN; actual Factory integration NOT_RUN.

This additive SDK seam requires no runtime or Hook modification. The public source cannot supply the governed executable, real package or state, approval, or independent verifier credentials.

## Required operator inputs

1. A separately authorized, exact native host executable hash; actual package archive bytes (or agreed canonical package byte artifact), receipt bytes and complete regular-file package/state snapshots. The authority pins both the package byte artifact and the exact snapshot used by the host. The preflight does not infer extraction equivalence.
2. A scoped run card and Factory policy with SHA-256/domain-separated digest pins independently obtained from authorized review; one disposable offline replay, network 21338, no spend or submission.
3. Authorized operator and distinct independent verifier identities, Ed25519 public key pin, world/owner/job/authority/epoch and exact RNG action.
4. The existing native replay command shape: `everarcade-host replay-verify --package <snapshot> --state <snapshot>`.

Use `nativeRunCardDigest(card)` and `snapshotDigest(files)` to calculate the **proposed** pins for independent review. Pass externally approved pins, not digests derived from the evidence at acceptance, to `verifyNativePreflight`. The test file illustrates the full input schema using synthetic bytes and a disposable key. The library only checks byte buffers; the operator must capture complete regular-file snapshots without symlinks, mount or path substitution, verify archive-to-snapshot correspondence, keep immutable copies and recheck before execution. Role identifiers are scope labels; the independent authority must authenticate their actual identities and approval. No execution, shell interpolation, signing, deployment or network calls are implemented by the preflight.

## Acceptance sequence

- Obtain reviewed card and actual byte pins; preflight.
- Execute only the approved binary in the authorized disposable environment against the verified package/state; retain command, exit code and actual receipt/state artifacts. Independently verify replay and evidence; do not self-attest.
- Obtain separately authorized Testnet action binding the actual native receipt, and verify validated transaction inclusion and signed consensus evidence. Previous standalone Testnet actions cannot be retroactively bound.
- Use the existing read-only Factory admission checker with the independently signed native replay attestation and exact event Blob, and exercise actual job-level durable deduplication and refusal on tampered/replayed evidence in the Factory. Read-only admission is not effect dispatch.
- Record each test separately. Do not claim end-to-end qualification until the real run passes.

## Reproduction

```sh
npm test
npm run test:verification
npm run verify:history
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=verification python -m unittest discover -s verification/test -v
```

147 JS tests (92 base + 55 verification), 10 Python groups. 18 new preflight cases use synthetic data; the actual host remains unverified for this job. Historical 15-case consensus ancestry is distinct evidence, not native replay or Factory deployment qualification.
