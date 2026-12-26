import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import type { AfterAttackCtx } from '@/lib/utils/rules/systems/types';
import { hasMarker } from '@/systems/wfrp/rules/combat/maneuvers/reaction-markers';
import { wfrpReactionStrikeAfterAttack } from '@/systems/wfrp/rules/combat/maneuvers/reaction-markers';
import type { OpposedResult } from '@/systems/wfrp/rules/combat/opposed';
import {
    attackWith,
    ctxOf,
    unit,
} from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { withReactionStrike } from '@/systems/wfrp/rules/combat/resolve-attack/steps/reaction-strike';
import { withRiposte } from '@/systems/wfrp/rules/combat/resolve-attack/steps/riposte';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const withTalent = (p: BattleParticipant, name: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [
            trait([{ kind: 'wfrpTalent', talent: name }], { key: 'tal' }),
        ],
    },
});

const miss = (): ResolvedAttack =>
    ({ isHit: false, lines: [], attackRoll: { isHit: false } }) as never;

const sword = () => ({ ...attackWith(), damageBonus: 8 });

const setup = (
    over: { talent?: string; charging?: boolean; rng?: () => number } = {}
) => {
    const attacker = over.charging
        ? withWfrpState(unit('a'), { moveMode: 'charge' })
        : unit('a');

    const target = withTalent(
        unit('t', ParticipantSide.ENEMY, 1),
        over.talent ?? 'riposte'
    );

    return {
        attacker,
        target,
        s: buildAttackSetup(
            ctxOf({ attacker, target, rng: over.rng ?? (() => 0.5) })
        ),
    };
};

const parryWin = (over: Partial<OpposedResult> = {}): OpposedResult =>
    ({
        attackerWon: false,
        netSl: -3,
        defender: {
            kind: 'parry',
            outcome: 'success',
            rawRoll: 30,
            roll: 30,
            sl: 3,
        },
        ...over,
    }) as never;

describe('riposte', () => {
    it('a won parry wounds the attacker with the parrying weapon', () => {
        const { s, attacker } = setup();

        const out = withRiposte(s, miss(), parryWin(), sword(), false);

        expect(out.attackerUpdate!(attacker).combatStats.currentHp).toBeLessThan(
            attacker.combatStats.currentHp
        );
        expect(JSON.stringify(out.lines)).toContain('battleWfrp.log.riposte');
    });

    it('a Martyr guardian suffers the riposte for the attacker, at the guardian\'s own Toughness', () => {
        const base = setup();

        const guardian = unit('g');

        const bearer = {
            ...base.attacker,
            battleData: {
                ...base.attacker.battleData,
                activeEffects: [
                    makeEffect('martyr', {
                        granted: {
                            casterId: 'g',
                            abilities: [trait([{ kind: 'wfrpMartyr' }], { key: 'm' })],
                        } as never,
                    }),
                ],
            },
        };

        const s = buildAttackSetup({
            ...ctxOf({ attacker: bearer, target: base.target, rng: () => 0.5 }),
            participants: [bearer, base.target, guardian],
        });

        const out = withRiposte(s, miss(), parryWin(), sword(), false);

        expect(out.attackerUpdate?.(bearer) ?? bearer).toEqual(bearer);
        expect(out.guardianUpdate?.id).toBe('g');
        expect(
            out.guardianUpdate!.apply(guardian).combatStats.currentHp
        ).toBeLessThan(guardian.combatStats.currentHp);
        expect(JSON.stringify(out.lines)).toContain('battleLog.attack.guard');
    });

    it.each([
        ['attacker won', parryWin({ attackerWon: true })],
        ['dodged', parryWin({ defender: { kind: 'dodge' } as never })],
        [
            'failed defence',
            parryWin({ defender: { kind: 'parry', outcome: 'failure' } as never }),
        ],
    ])('%s: nothing', (_n, o) => {
        const { s } = setup();

        const r = miss();

        expect(withRiposte(s, r, o, sword(), false)).toBe(r);
    });

    it('no talent, no weapon or an unopposed hit: nothing', () => {
        const r = miss();

        expect(
            withRiposte(setup({ talent: 'disarm' }).s, r, parryWin(), sword(), false)
        ).toBe(r);
        expect(withRiposte(setup().s, r, parryWin(), undefined, false)).toBe(r);
        expect(withRiposte(setup().s, r, parryWin(), sword(), true)).toBe(r);
    });
});

describe('reaction strike', () => {
    it('a charge and a passed test queue the free blow and spend the reaction', () => {
        const { s, target } = setup({
            talent: 'reactionStrike',
            charging: true,
            rng: () => 0,
        });

        const out = withReactionStrike(s, miss());

        const after = out.targetUpdate!(target);

        expect(hasMarker(after, 'reactionStrike')).toBe(true);
        expect(hasMarker(after, 'reactionSpent')).toBe(true);
    });

    it('a failed test only spends the reaction', () => {
        const { s, target } = setup({
            talent: 'reactionStrike',
            charging: true,
            rng: () => 0.99,
        });

        const after = withReactionStrike(s, miss()).targetUpdate!(target);

        expect(hasMarker(after, 'reactionStrike')).toBe(false);
        expect(hasMarker(after, 'reactionSpent')).toBe(true);
    });

    it('no charge, no talent or already spent: nothing', () => {
        const r = miss();

        expect(
            withReactionStrike(setup({ talent: 'reactionStrike' }).s, r)
        ).toBe(r);
        expect(
            withReactionStrike(setup({ charging: true }).s, r)
        ).toBe(r);

        const { s, target } = setup({
            talent: 'reactionStrike',
            charging: true,
            rng: () => 0,
        });

        const spent = withReactionStrike(s, miss()).targetUpdate!(target);

        const again = buildAttackSetup(
            ctxOf({
                attacker: s.ctx.attacker,
                target: spent,
                rng: () => 0,
            })
        );

        expect(withReactionStrike(again, r)).toBe(r);
    });

    it('the after-attack hook strikes back once and clears the marker', () => {
        const { s, target, attacker } = setup({
            talent: 'reactionStrike',
            charging: true,
            rng: () => 0,
        });

        const queued = withReactionStrike(s, miss()).targetUpdate!(target);

        let called = 0;

        const ctx = {
            participants: [attacker, queued],
            attackerId: 'a',
            defenderId: 't',
            counterStrike: (_p: boolean, from: { participants: BattleParticipant[] }) => {
                called += 1;

                expect(
                    hasMarker(
                        from.participants.find((p) => p.basicInfo.id === 't')!,
                        'reactionStrike'
                    )
                ).toBe(false);

                return null;
            },
        } as unknown as AfterAttackCtx;

        const out = wfrpReactionStrikeAfterAttack(ctx);

        expect(called).toBe(1);
        expect(
            hasMarker(
                out!.participants.find((p) => p.basicInfo.id === 't')!,
                'reactionStrike'
            )
        ).toBe(false);
        expect(wfrpReactionStrikeAfterAttack({ ...ctx, participants: [attacker, target] })).toBeNull();
    });
});
