---
name: stockconservation
description: Check integer stock conservation at every causal step and suppress unsafe conclusions.
---

# stockconservation

With a nonnegative opening quantity, add positive integer RECEIPT quantities
and subtract positive integer SHIP quantities. Check each causal prefix,
including the opening quantity. A later receipt cannot repair a negative
earlier prefix. Stop with the first offending sequence. Only give a closing
quantity when duplicate identity, sequence completeness and prefix checks
all pass. Otherwise return an explicit abstention and reason. This model
does not cover reservations, returns, lot control or real warehouse decisions.
A Knolo receipt proves retrieval of a pinned rule, not that a calculation
followed it; deterministic replay and tests independently check that calculation.
