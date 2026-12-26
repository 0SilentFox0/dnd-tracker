import { describe, expect, it, vi } from 'vitest';

import { attackWith, canonRules, ctxOf, legacyRules, unit } from './fixtures';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { wfrpAttackBlocked } from '@/systems/wfrp/rules/combat/maneuvers/disarm';
import { resolveMelee } from '@/systems/wfrp/rules/combat/resolve-attack/melee';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { TRAP_BLADE_COST } from '@/systems/wfrp/rules/combat/trap-blade';
import { ACTION_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

/** d100 rolls in the order they are drawn, the last one repeats */
const rolls = (...queue: number[]) => {
    let i = 0;

    return vi.fn(() => (queue[Math.min(i++, queue.length - 1)] - 0.5) / 100);
};

const sword = {
    ...attackWith(undefined, {
        qualities: [],
        flaws: [],
        bladed: true,
        hand: 'main',
    }),
    id: 'sword',
};

const hook = {
    ...attackWith(undefined, { qualities: [{ key: 'trapBlade' }], flaws: [] }),
    id: 'hook',
} as BattleAttack;

const armed = (p: BattleParticipant, ...attacks: BattleAttack[]) => ({
    ...p,
    battleData: { ...p.battleData, attacks },
});

const marked = (p: BattleParticipant, marker: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            {
                id: marker,
                name: marker,
                type: 'debuff',
                duration: 1,
                effects: [{ type: marker, value: 1 }],
            } as never,
        ],
    },
});

const resolve = (over: Partial<ResolveAttackCtx>) =>
    resolveMelee(buildAttackSetup(ctxOf(over)));

const detailsOf = (r: ReturnType<typeof resolveMelee>) =>
    ACTION_SLOT.read(r.attackRoll.system)?.attack;

const linesOf = (r: ReturnType<typeof resolveMelee>) => JSON.stringify(r.lines);

describe('resolveMelee', () => {
    it('rolls the attacker first, then the defence', () => {
        const rng = rolls(20, 80);

        const r = resolve({ rng });

        expect(r.isHit).toBe(true);
        expect(detailsOf(r)).toMatchObject({
            roll: 20,
            opposed: true,
            defender: { roll: 80 },
        });
        expect(rng).toHaveBeenCalledTimes(2);
    });

    it('a beaten target cannot parry', () => {
        const target = armed(unit('t', ParticipantSide.ENEMY, 1), hook);

        const kind = (t: BattleParticipant) =>
            detailsOf(resolve({ target: t, rng: rolls(20, 80) }))?.defender
                ?.kind;

        expect(kind(target)).toBe('parry');
        expect(kind(marked(target, 'beaten'))).toBe('dodge');
    });

    it('outnumbering raises the target number outside the canon modifiers', () => {
        const ally = unit('b', ParticipantSide.ALLY, 2);

        const a = unit('a');

        const t = unit('t', ParticipantSide.ENEMY, 1);

        const target = (participants: BattleParticipant[]) =>
            detailsOf(
                resolve({
                    attacker: a,
                    target: t,
                    participants,
                    rules: legacyRules,
                })
            )?.target ?? 0;

        expect(target([a, ally, t]) - target([a, t])).toBe(10);
    });
});

describe('resolveMelee: a critical defence', () => {
    const target = armed(unit('t', ParticipantSide.ENEMY, 1), hook);

    const attacker = armed(unit('a'), sword);

    // attacker 95 fails, the parry is a success on doubles, 50 for the location and the table
    const parried = (over: Partial<ResolveAttackCtx> = {}) =>
        resolve({
            attacker,
            target,
            attack: sword,
            rng: rolls(95, 11, 50),
            ...over,
        });

    const after = (r: ReturnType<typeof resolveMelee>) =>
        r.attackerUpdate?.(attacker) ?? attacker;

    it('wounds the attacker', () => {
        const r = parried({ target: armed(target, attackWith()) });

        expect(r.isHit).toBe(false);
        expect(linesOf(r)).toContain('battleWfrp.log.counterCrit');
        expect(after(r).battleData.activeEffects.length).toBeGreaterThan(0);
    });

    it('is no Critical Hit in the legacy wound model', () => {
        expect(linesOf(parried({ rules: legacyRules }))).not.toContain(
            'battleWfrp.log.counterCrit'
        );
    });

    it('a Trap Blade weapon asks the defender and takes the blade instead', () => {
        const negate = vi.fn(() => true);

        const r = parried({ crit: { negate } as never });

        expect(negate).toHaveBeenCalledWith(
            expect.objectContaining({ holder: target, cost: TRAP_BLADE_COST })
        );
        expect(linesOf(r)).toContain('battleWfrp.log.trapBladeCaught');
        expect(linesOf(r)).not.toContain('battleWfrp.log.counterCrit');
        expect(wfrpAttackBlocked(after(r), sword, canonRules)).toBe(true);
    });

    it('a refused Trap Blade leaves the Critical Hit', () => {
        const r = parried({ crit: { negate: () => false } as never });

        expect(linesOf(r)).toContain('battleWfrp.log.counterCrit');
        expect(wfrpAttackBlocked(after(r), sword, canonRules)).toBe(false);
    });
});
