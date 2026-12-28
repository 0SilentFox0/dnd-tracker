// A battle whose rules copy was taken before the section existed: it plays, is undone and takes newcomers
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { d20Setup } from '../economy-parity/kit';
import { CORE_MOVES } from '../economy-parity/moves';
import { playBattle } from '../economy-parity/random';
import { packRules } from '../magic-layers-parity/world';
import { watchTables } from './watch';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import {
    addParticipantSchema,
    createAddParticipantMutation,
} from '@/lib/server/battles/mutations/add-participant/add-participant-mutation';
import { defaultSourceLoaders } from '@/lib/server/battles/mutations/source-loaders';
import type { Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

const stored = (): Ruleset => {
    const rules: Partial<Ruleset> = { ...packRules('srd-5.2') };

    delete rules.actionBudgets;

    return rules as Ruleset;
};

const [unit] = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/units.json'),
        'utf8'
    )
) as { name: string }[];

const add = createAddParticipantMutation({
    ...defaultSourceLoaders,
    loadUnit: (async () => ({
        ...unit,
        id: 'late',
        campaignId: 'c1',
        raceId: null,
        knownSpells: [],
        avatar: null,
    })) as never,
    loadRace: (async () => undefined) as never,
    buildContext: async () => undefined,
});

const body = addParticipantSchema.parse({
    sourceId: 'late',
    type: ParticipantSourceType.UNIT,
    side: ParticipantSide.ENEMY,
});

describe('a battle started before the section existed', () => {
    it('never gets an action budget', async () => {
        let added = 0;

        // `apply` below is the watched one, so the newcomer is checked and undone like any request
        const watch = watchTables(async (table, n) => {
            if (n !== 8 || table.ctx.scene.status !== 'active') return;

            const size = table.ctx.participants.length;

            await table.apply('add', (c) => add(c, body));
            added += table.ctx.participants.length - size;
        });

        try {
            for (let seed = 1; seed <= 25; seed++) {
                watch.begin(`seed ${seed}`);

                await playBattle(
                    {
                        ...d20Setup('dnd5e', 'srd-5.2', stored),
                        seeds: 1,
                        moves: CORE_MOVES,
                    },
                    seed,
                    {}
                );
            }
        } finally {
            watch.restore();
        }

        expect(watch.result.problems.slice(0, 8)).toEqual([]);
        expect(watch.result.budgeted).toBe(0);
        expect(watch.result.rollbacks).toBeGreaterThan(25);
        expect(added).toBeGreaterThan(20);
    }, 300_000);
});
