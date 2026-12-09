# 11d-1 simplify report

Changed: hit-rider.ts only (wrapped two over-long lines left by the riders work; no behaviour change).
Reviewed and left: flag-rows-save/spell, flag-kit, heal-pool, hp-dot, dot-tick, turn-flags, own-action, rest-benefit, utility-cast-rest, grapple effect, spell-failure, condition-keys. Already factored, no existing lib/utils duplicates found (upcast dice merging, cantripTier reused). Added comments are one-line "why" ones; none removed. Possible later: share the dice-count bump between riderDice and scaleRiderEffect (left, tiny).
Prettier is not enforced (51 pre-existing unformatted files), so no mass reformat.
Tests: scoped suite 7146 pass, 1 fail (known tool-schemas 30444 > 30310); test:ratchets 829 pass; cycles 0 SCC; eslint --fix on all touched non-test files clean.
