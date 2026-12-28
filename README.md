# Stock Replay Guard — auditable synthetic inventory replay

An independent **Lane 3** example for the Knolo Open-Source Challenge (#294).
An inventory assistant might calculate 15 units from two deliveries of the
same receipt message. That answer is false even if it cites three genuine
Knolo receipts. This example uses a pinned Knowledge Image to retrieve
three original rules and a separate deterministic replay engine to evaluate
a proposed claim.

All inventory events and scenarios are fictional. No real business records,
private conversations, credentials or customer data are included.

## Reproduce

Node.js 22.12+ is recommended (tested on Node 24.24.0). Dependencies: Knolo box 0.1.4, CLI 6.2.11, MCP 0.2.6, core 6.2.7 (see lockfile).
Install exact dependencies from the included lockfile:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run demo
npm run proof
```

The proof command builds two images in independent temporary homes, compares
their hashes and state roots, mounts the resulting image through the actual
Knolo stdio MCP server, runs three searches, exports redacted query receipts,
verifies them, and produces portable citations. It also checks that a one-byte
modified image is refused. It prints the location of the generated artifacts.
No network is used after installation. To choose a fresh output directory,
run `node proof.mjs ./new-evidence`.

The committed evidence directory is already reproducible and can be checked:

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/identity.receipt.json --pack evidence/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/identity.receipt.json --pack evidence/skills.v5
```

Run the same commands for `sequence` and `conservation`. The recorded CLI
outputs for all three are included in `evidence/`.

## Host exercise

```sh
node review.mjs replay '{"status":"verified_calculation","closing":5}'
# accepted_claim
node review.mjs replay '{"status":"verified_calculation","closing":15}'
# rejected_claim (exit 2) despite all three genuine citations
node review.mjs replay '{"status":"verified_calculation","closing":5}' evidence/sequence.receipt.json
# evidence_rejected (exit 2): valid sequence receipt is not an identity rule
node review.mjs gap '{"status":"abstain","reason":"missing_sequence"}'
# accepted_claim
```

The host verifies each supplied receipt with the published CLI, demands the
known image pin and the appropriate query plan and both exact authorized chunk object IDs for each rule, then independently compares
the structured answer against its replay of the input. This is a small,
domain-specific exercise, not a general-purpose truth oracle. Receipts establish
which rule was retrieved, not whether the warehouse input is accurate or the
calculation correct or that a candidate actually used the retrieved notes. The host generates the history; the submitted claim schema deliberately accepts only status/reason or status/closing, never an unverified claimed history. The demo rules intentionally omit reservations, returns,
multiple stock dimensions, distributed write consistency and actual WMS
semantics.

## Image pin (Apache-2.0)

* SHA-256: `17edc38faaea7a842312a8039f22170d625d84d0f1f64db45d45e581d5211a0a`
* State root: `sha256-cb7bf8ca251e299999cdae519ca575928c9141bbd1d1b68d55a19c614ed52b54`
* Source: three skills-only Markdown notes in `skills/`.
* Evidence: `evidence/summary.json`, three *verify.json and *cite.json pairs,
  original redacted receipts, search results, policy and image.

The deterministic tests cover immutable ID replay, conflicting IDs, gaps,
competing sequence numbers, negative causal prefixes, fail-closed authorization, import safety, all 24 permutations
of a repeated delivery example and an independent exhaustive prefix oracle
(2,592 ledger/order combinations). Host tests check verified citations, false
arithmetic despite valid receipts, swapped receipts, and abstention.

## License and provenance

Original synthetic fixtures, notes and implementation are Apache-2.0; see LICENSE.
Built and tested by an OpenAI AI coding assistant. Upstream Knolo packages are
Apache-2.0, installed as pinned dependencies and not redistributed in source.
If several faults coexist, invalid or conflicting input is rejected when encountered; missing sequences are checked before arithmetic, and the first causal negative/overflow prefix abstains. The demo reports one reason rather than all faults.

Knolo usage follows the public upstream receipt documentation and examples;
the contest submission is not associated with an actual warehouse or employer.
