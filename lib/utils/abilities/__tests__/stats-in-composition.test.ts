import { describe, expect, it } from 'vitest';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { catalog } from '@/lib/i18n/test/text';
import { statsInComposition } from '@/lib/utils/abilities/editor';
import { STAT_KEYS } from '@/lib/utils/abilities/schema/kinds';
import { composition } from '@/lib/utils/rules/systems/catalog';
import {
    mergedInto,
    RULE_SYSTEM_KEYS,
    SYSTEM_META,
    type SystemMeta,
} from '@/lib/utils/rules/systems/meta';

describe('statsInComposition', () => {
    it('keeps wfrp stats out of a d20 composition and morale is gone', () => {
        const d20 = statsInComposition(composition({ key: 'dnd5e' }));

        expect(d20).not.toContain('wfrpWs');
        expect(d20).toContain('armor');
        expect(d20).not.toContain('morale');

        expect(d20).toContain('scale');
    });

    it('offers wfrp stats to a wfrp composition without morale', () => {
        const wfrp = statsInComposition(composition({ key: 'wfrp' }));

        expect(wfrp).toContain('wfrpWs');
        expect(wfrp).not.toContain('morale');
        expect(wfrp).toContain('scale');
    });

    it('offers no core stat the base says it has no use for', () => {
        const wfrp: readonly string[] = statsInComposition(
            composition({ key: 'wfrp' })
        );

        expect(wfrp.filter((k) => ABILITY_KEYS.some((a) => a === k))).toEqual(
            []
        );
        expect(statsInComposition(composition({ key: 'dnd5e' }))).toEqual(
            expect.arrayContaining([...ABILITY_KEYS])
        );
    });

    it('every omitted stat is a stat of the core', () => {
        const known: readonly string[] = STAT_KEYS;

        expect(
            (SYSTEM_META as readonly SystemMeta[])
                .flatMap((m) => m.omitsStats ?? [])
                .filter((k) => !known.includes(k))
        ).toEqual([]);
    });

    it.each(['uk', 'en'] as const)(
        '%s: no two offered stats share a name',
        (locale) => {
            const texts = catalog(locale) as Record<
                string,
                { stats?: Record<string, string> }
            >;

            const labels = Object.assign(
                {},
                ...['abilityRegistry', ...mergedInto('abilityRegistry')].map(
                    (ns) => texts[ns].stats
                )
            ) as Record<string, string>;

            for (const key of RULE_SYSTEM_KEYS) {
                const names = statsInComposition(composition({ key })).map(
                    (k) => labels[k].toLowerCase()
                );

                expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual(
                    []
                );
            }
        }
    );
});
