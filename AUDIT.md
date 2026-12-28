# Review and validation

An independent specification review by two AI models (Astra and Gemini) identified
a fail-open optional-chaining comparison in the receipt guard and an import-time
entry-point hazard. Both were fixed. The guard now requires the two exact
authorized chunk IDs from the pinned rule; new tests reject missing authorization,
missing/malformed arrays, single/replaced/duplicated hits and malformed terms.
An actual node -e import is also tested.

On Node v24.24.0, all 15 tests passed after a clean npm ci (including 2,592
independent ledger/order combinations). A fresh two-build proof replay produced
the identical committed image SHA-256 and state root, three verified portable
receipts and citations, and rejected a one-byte change to the image. Individual
receipt IDs may change between runs. The independent models reviewed the
specification, not the execution; execution was performed separately.
