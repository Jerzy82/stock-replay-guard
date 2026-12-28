---
name: stocksequence
description: Reassemble a causal stock event sequence and identify missing or competing versions.
---

# stocksequence

A synthetic ledger has a declared inclusive sequence watermark, issued by the
source independently of message arrival. After exact replay collapse, require
exactly one distinct event for each sequence number from one to the watermark.
Arrival order may be arbitrary. Missing sequence numbers mean the aggregate
is incomplete; different IDs at the same sequence mean it is ambiguous.
An event beyond the declared watermark is not part of this snapshot; this demo
rejects it rather than silently combining snapshots. Replay accepted events in
ascending sequence, not ingestion order.
