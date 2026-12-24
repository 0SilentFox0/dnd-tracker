import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/constants';
import { SKILL_CATALOG } from '@/systems/wfrp/rules/skills/catalog';

export const WFRP_SKILL_TEST_KEYS: readonly string[] = SKILL_CATALOG.filter(
    (s) => s.spec === 'none'
).map((s) => s.key);

/** Keys a spell's `systemTest` and an attribute `endTest` may name */
export const WFRP_TEST_KEYS: readonly string[] = [
    ...CHARACTERISTIC_KEYS,
    ...WFRP_SKILL_TEST_KEYS,
];
