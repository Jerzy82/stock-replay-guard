---
name: stockduplicate
description: Replay immutable warehouse event identifiers and reject inconsistent repeat payloads.
---

# stockduplicate

For a single fictional stock ledger, an event ID is an immutable identity.
Collapse repeat IDs only when the normalized business tuple (sequence, operation,
quantity) agrees exactly. Arrival position is not part of the business tuple.
Never count a repeated event twice. If an ID has conflicting payloads, abstain
from the whole aggregate instead of guessing which version is correct. Report
the conflicting ID and require reconciliation. These are rules of this demo,
not claims about a particular warehouse product.
