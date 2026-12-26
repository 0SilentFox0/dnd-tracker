import { describe, expect, it, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { ServerStrike } from '@/lib/utils/battle/actions/types';
import { applyDOTEffects } from '@/lib/utils/battle/turn/effects';
import { processTurnStart } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { validateCoreAction } from '@/systems/d20/rules/actions/availability';
import { runCoreAction } from '@/systems/d20/rules/actions/run';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const phantasm = (over: Partial<ActiveEffect['dotDamage']> = {}) =>
    makeEffect('phantasm', {
        type: 'debuff',
        armed: true,
        duration: 10,
        name: 'Phantasmal Force',
        source: { participantId: 'caster', name: 'Caster' },
        dotDamage: {
            damagePerRound: 9,
            damageType: 'psychic',
            tick: 'sourceTurnStart',
            studyDc: 14,
            ...over,
        },
    });

const withHp = (p: BattleParticipant, effects: ActiveEffect[] = []) => ({
    ...p,
    combatStats: { ...p.combatStats, currentHp: 40, maxHp: 40 },
    battleData: { ...p.battleData, activeEffects: effects },
});

const caster = () =>
    withHp(
        placed('caster', { at: { x: 0, y: 0 }, side: ParticipantSide.ALLY })
    );

const victim = (effects: ActiveEffect[] = [phantasm()]) =>
    withHp(
        placed('victim', { at: { x: 3, y: 0 }, side: ParticipantSide.ENEMY }),
        effects
    );

const hpOf = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)!.combatStats.currentHp;

describe('dot.tick sourceTurnStart', () => {
    it('hurts the holder when the source starts its turn, not when the holder does', () => {
        const ps = [caster(), victim()];

        const atSource = processTurnStart(
            ps[0],
            1,
            ps,
            () => 0,
            null,
            DEFAULT_RULES
        );

        expect(hpOf(atSource.participants, 'victim')).toBe(31);
        expect(atSource.abilityMessages.length).toBeGreaterThan(0);

        const atHolder = processTurnStart(
            ps[1],
            1,
            ps,
            () => 0,
            null,
            DEFAULT_RULES
        );

        expect(hpOf(atHolder.participants, 'victim')).toBe(40);
    });

    it('is ignored by the plain start-of-turn pass', () => {
        const v = victim();

        expect(
            applyDOTEffects(v, { rules: DEFAULT_RULES, participants: [v] })
                .damage
        ).toBe(0);
    });

    it('another source leaves the effect alone', () => {
        const other = withHp(
            placed('other', { at: { x: 1, y: 1 }, side: ParticipantSide.ALLY })
        );

        const ps = [caster(), other, victim()];

        const turn = processTurnStart(
            other,
            1,
            ps,
            () => 0,
            null,
            DEFAULT_RULES
        );

        expect(hpOf(turn.participants, 'victim')).toBe(40);
    });

    it('a dot without the tick is untouched by the source turn', () => {
        const plain = makeEffect('dot', {
            type: 'debuff',
            armed: true,
            duration: 3,
            source: { participantId: 'caster', name: 'Caster' },
            dotDamage: { damagePerRound: 7, damageType: 'acid' },
        });

        const ps = [caster(), victim([plain])];

        const turn = processTurnStart(
            ps[0],
            1,
            ps,
            () => 0,
            null,
            DEFAULT_RULES
        );

        expect(hpOf(turn.participants, 'victim')).toBe(40);
    });
});

describe('Study on an effect on yourself', () => {
    const run = (rng: () => number, effects = [phantasm()]) => {
        const v = victim(effects);

        return runCoreAction({
            body: { action: 'study', participantId: 'victim' },
            participants: [caster(), v],
            map: testMap(8, 3),
            round: 1,
            rules: DEFAULT_RULES,
            rng,
            strike: vi.fn<ServerStrike>(),
            battleId: 'b',
        });
    };

    it('is offered only while such an effect is on the actor', () => {
        const v = victim();

        expect(
            validateCoreAction('study', v, [v], testMap(8, 3), DEFAULT_RULES)
        ).toBeNull();

        const clean = victim([]);

        expect(
            validateCoreAction(
                'study',
                clean,
                [clean],
                testMap(8, 3),
                DEFAULT_RULES
            )
        ).not.toBeNull();
    });

    it('a success removes the phantasm', () => {
        const r = run(() => 0.99);

        const after = r.participants.find((p) => p.basicInfo.id === 'victim')!;

        expect(after.battleData.activeEffects).toHaveLength(0);
        expect(after.actionFlags.hasUsedAction).toBe(true);
    });

    it('a failure keeps it and still spends the action', () => {
        const r = run(() => 0);

        const after = r.participants.find((p) => p.basicInfo.id === 'victim')!;

        expect(after.battleData.activeEffects).toHaveLength(1);
        expect(after.actionFlags.hasUsedAction).toBe(true);
    });
});
