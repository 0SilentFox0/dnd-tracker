import { describe, expect, it } from 'vitest';

import { hasMomentum } from '../../combat/momentum';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { WFRP_RULES } from '../../rules-preset';
import { withWfrpState } from '../../state';
import { trait } from '../../traits/__tests__/fixtures';
import { wfrpAdvantageDrain } from '../advantage-drain';

import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const rules = RulesetSchema.parse(WFRP_RULES);

const map = { cols: 60, rows: 60 } as unknown as BattleMapConfig;

const fighter = (
    id: string,
    side: 'ally' | 'enemy',
    x: number,
    drain?: object
): BattleParticipant => {
    const p = caster();

    return withWfrpState(
        {
            ...p,
            basicInfo: { ...p.basicInfo, id, name: id, side },
            battleData: {
                ...p.battleData,
                position: { x, y: 0 },
                resolvedAbilities: drain ? [trait([drain])] : [],
            },
        } as BattleParticipant,
        { momentum: true }
    );
};

const run = (ps: BattleParticipant[]) =>
    wfrpAdvantageDrain({
        participants: ps,
        round: 2,
        rng: Math.random,
        rules,
        map,
        applyDamage: undefined as never,
    });

const cellsFor = (feet: number) => Math.floor(feet / cellFeetOf(rules));

describe('wfrpAdvantageDrain', () => {
    const aura = { kind: 'wfrpAdvantageDrain', rangeFt: 30 };

    it('strips Advantage from enemies in range only', () => {
        const near = fighter('near', 'enemy', cellsFor(20));

        const far = fighter('far', 'enemy', cellsFor(60));

        const ally = fighter('ally', 'ally', cellsFor(10));

        const r = run([fighter('w', 'ally', 0, aura), near, far, ally]);

        const by = (id: string) =>
            r.participants.find((p) => p.basicInfo.id === id) as BattleParticipant;

        expect(hasMomentum(by('near'))).toBe(false);
        expect(hasMomentum(by('far'))).toBe(true);
        expect(hasMomentum(by('ally'))).toBe(true);
        expect(r.messages).toHaveLength(1);
    });

    it('does nothing without the aura', () => {
        const r = run([fighter('w', 'ally', 0), fighter('e', 'enemy', 1)]);

        expect(r.participants.every(hasMomentum)).toBe(true);
        expect(r.messages).toEqual([]);
    });
});
