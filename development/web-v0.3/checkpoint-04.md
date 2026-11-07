# Checkpoint 04 — Geometry workbench

Experimental scientific-tools navigation **without changes to the mathematical engine**.

- Shows the current coordinate list and counts of assigned expressions and function dependencies from the *existing live inspector*.
- Opens the already implemented Scientific Tools inspector / Algebra Trail, metric library, and command reference.
- Offers seven diagnostic templates (geometry, metric compatibility, Ricci symmetry, contracted Bianchi, Ricci squared, Weyl squared, geodesics), with Spanish and English labels.
- "Insert cell" uses the existing worksheet button and its own input event. It **does not execute** the inserted command. Every command requires an appropriate previously loaded metric; error/unsupported-geometry behavior remains with the engine.

This is a **workflow parity improvement**, not a claim of full native macOS inspector equivalence.

Unit test: `node development/web-v0.3/test-science.cjs`. Manual testing of each template and output is required before merging.
