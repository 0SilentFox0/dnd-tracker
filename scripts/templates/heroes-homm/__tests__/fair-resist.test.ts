import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { immunityAbilities } from '@/lib/utils/abilities/build/immunities';
import { buildPartyPower, pickEnemyRoster } from '@/lib/utils/battle/balance';
import { D20_MODEL } from '@/lib/utils/battle/balance/__tests__/d20-model';
import { unitResistances } from '@/lib/utils/battle/balance/resist';
import {
    unitRowStats,
    type UnitStatsRow,
} from '@/lib/utils/battle/balance/unit-library';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { HEROES } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import { d20RowData } from '@/scripts/shared/d20-row-data';

async function packUnit(key: string) {
    const row = {
        ...d20RowData({ ...HEROES.bySlug('units', key), raceId: null }),
        campaignId: 'c',
        immunities: [],
    } as unknown as UnitFromPrisma;

    const participant = await createBattleParticipantFromUnit(
        row,
        '',
        ParticipantSide.ENEMY,
        1,
        {},
        DEFAULT_RULES
    );

    const resist = unitResistances(participant, DEFAULT_RULES);

    return {
        participant,
        resist,
        stats: unitRowStats(row as unknown as UnitStatsRow, new Map(), resist),
    };
}

const heroes = (damageKey: string) =>
    buildPartyPower(
        [1, 2, 3].map(() => ({
            stats: {
                dpr: 12,
                hp: 40,
                toHit: 7,
                ac: 15,
                weaponDpr: 12,
                damageKey,
            },
            hero: true,
        })),
        D20_MODEL
    );

const size = (roster: Array<{ quantity: number }> | undefined) =>
    (roster ?? []).reduce((a, r) => a + r.quantity, 0);

describe('опори в чесному балансі', () => {
    it('Скелет-воїн: опори читаються з учасника бою (Великий щит)', async () => {
        const { resist } = await packUnit('necromancers-skeleton-warrior');

        expect(resist['ranged:piercing']).toBe(30);
        expect(resist['melee:piercing'] ?? 0).toBe(0);
        expect(resist['melee:bludgeoning'] ?? 0).toBe(0);
    });

    it('КБ і повний бонус атаки беруться з рядка пакета', async () => {
        const { stats } = await packUnit('humans-marksman');

        expect(stats).toMatchObject({ ac: 13, attackBonus: 6 });
    });

    it('Скелет-воїн проти лучників — не більший склад, ніж проти булав', async () => {
        const { stats } = await packUnit('necromancers-skeleton-warrior');

        const bows = pickEnemyRoster(heroes('ranged:piercing'), [stats]);

        const maces = pickEnemyRoster(heroes('melee:bludgeoning'), [stats]);

        expect(size(bows?.roster)).toBeLessThanOrEqual(size(maces?.roster));
    });

    it('імунітет до магії з поля immunities доходить до опору `spell`', async () => {
        const { participant } = await packUnit('necromancers-skeleton-warrior');

        const immune = {
            ...participant,
            battleData: {
                ...participant.battleData,
                resolvedAbilities: immunityAbilities(['магії'], {
                    type: 'unit',
                    id: 'x',
                }),
            },
        };

        expect(unitResistances(immune, DEFAULT_RULES)).toMatchObject({
            spell: 100,
        });
    });
});
