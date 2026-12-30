// Battles of the pack fighters play to an end in the rules of each registered base
import type { Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { d20Setup } from '@/lib/__tests__/economy-parity/kit';
import { WFRP_SETUP } from '@/lib/__tests__/economy-parity/wfrp';
import { packRules, spellsOf } from '@/lib/__tests__/magic-layers-parity/world';
import { ParticipantSide } from '@/lib/constants/battle';
import { SIM_LIMITS } from '@/lib/constants/battle/simulation';
import { mulberry32 } from '@/lib/utils/common/rng';
import { playBattle } from '@/lib/workers/battle-sim/table';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('@/lib/__tests__/magic-layers-parity/db')).prisma,
}));

const d20 = (name: string, pack: 'srd-5.2' | 'heroes-homm') => ({
    ...d20Setup(name, pack, () => packRules(pack)),
    spellRows: () => spellsOf(pack) as unknown as Spell[],
});

const BASES = [
    d20('dnd5e', 'srd-5.2'),
    d20('homm', 'heroes-homm'),
    { ...WFRP_SETUP, spellRows: () => [] as Spell[] },
];

// made-up kit abilities that, with no target of their own, take the user's own action away
const SELF_HARM = new Set(
    ['stun', 'slow', 'wither', 'daze'].map((id) => `skill:${id}:${id}`)
);

const sided = (fighters: BattleParticipant[]) =>
    fighters.map((p, i) => ({
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: p.battleData.resolvedAbilities.filter(
                (a) => !SELF_HARM.has(a.key)
            ),
        },
        basicInfo: {
            ...p.basicInfo,
            side: i < 2 ? ParticipantSide.ALLY : ParticipantSide.ENEMY,
        },
    }));

describe.each(BASES)('a simulated battle of $name', (base) => {
    it('plays to the end or to the round limit', async () => {
        base.store();

        for (let seed = 0; seed < 5; seed++) {
            const fighters = sided(await base.fighters(mulberry32(seed)));

            const battle = await playBattle(
                { rules: base.rules(), fighters, inputs: {} },
                base.spellRows(),
                seed
            );

            expect(battle.rounds).toBeLessThanOrEqual(SIM_LIMITS.rounds);
            expect(battle.dropped).toBeUndefined();
            expect(
                battle.heroes.reduce((sum, h) => sum + h.damage, 0)
            ).toBeGreaterThan(0);
        }
    });
});
