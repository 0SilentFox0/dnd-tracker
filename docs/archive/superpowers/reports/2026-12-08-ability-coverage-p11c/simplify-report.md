# p11c2 simplify
- trade-markers: withoutTradeMarker -> withoutMarker(p, type: string); reaction-markers drops its duplicate withoutPending.
- disarm.ts: local hasMarker replaced by import from trade-markers.
- riposte.ts: removed the redundant `win` intermediate object.
Tests: test:related (711 files, 6486 tests) pass; cycles 0 SCC.
