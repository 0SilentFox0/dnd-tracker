# Simplify report (p12)
Reviewed break-free/stanch/self-or-ally, depart-condition, zone-upcast, monster-action-helpers. No cross-file duplication worth merging (shared pieces already in self-or-ally / helpers).
Changed: break-free.ts - extracted duplicated immune/vulnerable factor into `damageFactor`. tsc clean.
