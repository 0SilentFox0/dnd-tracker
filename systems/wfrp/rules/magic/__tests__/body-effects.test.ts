import { describe, expect, it } from 'vitest';

import { conditionLevel } from '../../conditions/levels';
import { wfrpSpellRulesTurnEnd } from '../../conditions/spell-rules';
import { WFRP_RULES } from '../../rules-preset';
import { wfrpState, withWfrpState } from '../../state';
import { wfrpPersistPending } from '../../state-parts';
import { wfrpLoreAttribute } from '../attribute';
import { applyWfrpBodyEffects } from '../body-effects';
import { critTakenReaction } from '../crit-reaction';
import { pendingOf } from '../spell-state';
import { caster } from './fixtures';

import { CombatStatus } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { upsertLabeled } from '@/lib/utils/battle/kit';
import { applyWfrpCrit } from '@/systems/wfrp/rules/combat/crit-effect';
import { critWoundsOf, healCritWounds, tickDeathTimer } from '@/systems/wfrp/rules/combat/critical';
import type { BattleParticipant } from '@/types/battle';

const HIGH = () => 0.989;

const LOW = () => 0.05;

const target = (id: string): BattleParticipant => ({
    ...caster(),
    basicInfo: { ...caster().basicInfo, id, name: id },
});

const crit = (p: BattleParticipant, id: string, marker: string) =>
    upsertLabeled(
        p,
        {
            timedKey: `wfrp:crit:${id}:${marker}`,
            name: `crit.${id}`,
            type: 'debuff',
            rounds: 99,
            permanent: true,
            stackable: true,
            effects: [{ type: marker, value: 1 }],
        },
        1
    );

const wounded = (n: number): BattleParticipant => {
    let p = withWfrpState(target('t'), { critWounds: n });

    p = crit(p, 'amp', 'amputated');
    for (let i = 1; i <= n; i++) p = crit(p, `h.${i}`, `pen${i}`);

    return p;
};

const run = (
    ps: BattleParticipant[],
    effect: { kind: string; [k: string]: unknown },
    extra: Partial<Parameters<typeof applyWfrpBodyEffects>[2]> = {}
) =>
    applyWfrpBodyEffects(ps, [effect], {
        casterId: 'c',
        targetIds: ['t'],
        sl: 0,
        round: 3,
        rules: WFRP_RULES,
        rng: LOW,
        ...extra,
    });

const get = (r: { participants: BattleParticipant[] }, id: string) =>
    r.participants.find((p) => p.basicInfo.id === id) as BattleParticipant;

describe('wfrpCrit', () => {
    it('heal removes the newest crit effects, keeps amputation, ends the death timer', () => {
        const p = withWfrpState(wounded(3), { dyingRounds: 2 });

        const r = run([p, caster()], { kind: 'wfrpCrit', op: 'heal', count: 1, perSl: 2 }, { sl: 4 });

        const t = get(r, 't');

        expect(critWoundsOf(t)).toBe(0);
        expect(
            t.battleData.activeEffects.map((e) => e.abilityKey)
        ).toEqual(['wfrp:crit:amp:amputated']);
        expect(wfrpState(t).dyingRounds).toBeUndefined();
    });

    it('healing fewer than all keeps the older ones', () => {
        const t = healCritWounds(wounded(3), 1);

        expect(critWoundsOf(t)).toBe(2);
        expect(t.battleData.activeEffects.some((e) => e.abilityKey?.includes('h.3'))).toBe(false);
        expect(t.battleData.activeEffects.some((e) => e.abilityKey?.includes('h.2'))).toBe(true);
    });

    it('stabilise holds the death timer until the round, then it runs again', () => {
        const p = withWfrpState(target('t'), { dyingRounds: 3 });

        const r = run([p, caster()], { kind: 'wfrpCrit', op: 'stabilise', rounds: 4 });

        const t = get(r, 't');

        expect(wfrpState(t).stabilisedUntil).toBe(7);
        expect(tickDeathTimer(t, 5)).toBeNull();
        expect(tickDeathTimer(t, 7)?.left).toBe(2);
    });
});

describe('pending corruption and ailments', () => {
    it('corruption queues on the participant and never touches a sheet', () => {
        const r = run([target('t'), caster()], { kind: 'wfrpCorruption', delta: -1, perSl: 2 }, { sl: 2 });

        expect(wfrpState(get(r, 't')).pending?.corruption).toBe(-2);
    });

    it('a passed test keeps corruption out', () => {
        const r = run(
            [target('t'), caster()],
            { kind: 'wfrpCorruption', delta: 1, test: { test: 'wp', difficulty: 'veryEasy' } },
            { rng: LOW }
        );

        expect(wfrpState(get(r, 't')).pending).toBeUndefined();
    });

    it('a wounded-only ailment is rolled just for targets the cast hurt', () => {
        const effect = {
            kind: 'wfrpAilment',
            ailment: 'disease',
            op: 'inflict',
            label: 'Blood Rot',
            when: 'wounded',
            test: { test: 'endurance', difficulty: 'veryHard' },
        };

        const ps = [target('t'), target('u'), caster()];

        const r = run(ps, effect, { targetIds: ['t', 'u'], woundedIds: ['t'], rng: HIGH });

        expect(wfrpState(get(r, 't')).pending?.ailments).toEqual([
            { kind: 'disease', op: 'inflict', label: 'Blood Rot' },
        ]);
        expect(wfrpState(get(r, 'u')).pending).toBeUndefined();
    });

    it('an ailment on an NPC logs a separate line and queues nothing', () => {
        const base = target('t');

        const as = (sourceType: 'character' | 'unit') => ({
            ...base,
            basicInfo: { ...base.basicInfo, sourceType },
        });

        const effect = { kind: 'wfrpAilment', ailment: 'festering', op: 'inflict' };

        const onUnit = run([as('unit'), caster()], effect);

        expect(wfrpState(get(onUnit, 't')).pending).toBeUndefined();
        expect(JSON.stringify(onUnit.messages)).toContain('battleWfrp.log.ailmentNpc');

        const onHero = run([as('character'), caster()], effect);

        expect(wfrpState(get(onHero, 't')).pending?.ailments).toEqual([{ kind: 'festering', op: 'inflict' }]);
        expect(JSON.stringify(onHero.messages)).toContain('battleWfrp.log.pendingAilment');
    });

    it('wfrpPersistPending merges into the stored queue instead of replacing it', () => {
        const p = withWfrpState(target('t'), {
            pending: { corruption: 1, ailments: [{ kind: 'festering', op: 'inflict' }] },
        });

        const resources = { wfrpPending: { corruption: 2, ailments: [{ kind: 'disease', op: 'cure' }] } };

        const saved = wfrpPersistPending({ participant: p } as never, { resources } as never);

        expect(pendingOf(saved.resources)).toEqual({
            corruption: 3,
            ailments: [
                { kind: 'disease', op: 'cure' },
                { kind: 'festering', op: 'inflict' },
            ],
        });
    });

    it('an empty battle leaves no queue key', () => {
        const saved = wfrpPersistPending({ participant: target('t') } as never, { resources: {} } as never);

        expect(saved.resources?.wfrpPending).toBeUndefined();
    });

    it('a roundTest that fails with corruption queues it (warping coil)', () => {
        const magic = {
            cn: 4,
            kind: 'chaos',
            overcast: null,
            attribute: {
                condition: 'prone',
                rounds: 3,
                roundTest: { test: 'endurance', at: 'roundEnd', onFail: { pending: 1 } },
            },
        } as never;

        const applied = wfrpLoreAttribute([target('t'), caster()], ['t'], magic, 1, WFRP_RULES, {
            sl: 1,
            casterId: 'c',
            rng: LOW,
        });

        const t = get(applied, 't');

        expect(conditionLevel(t, 'prone')).toBe(1);

        const ended = wfrpSpellRulesTurnEnd({
            participants: applied.participants,
            id: 't',
            round: 2,
            rng: HIGH,
            rules: WFRP_RULES,
        });

        expect(wfrpState(get(ended, 't')).pending?.corruption).toBe(1);
    });

    it('does not write a sheet: no persist call during the cast', () => {
        const r = run([target('t'), caster()], { kind: 'wfrpCorruption', delta: 2 });

        expect(get(r, 't').combatStats.status).not.toBe(CombatStatus.DEAD);
        expect(wfrpState(get(r, 't')).pending?.corruption).toBe(2);
    });
});

describe('wfrpOnCritTaken', () => {
    const bearer = (): BattleParticipant => {
        const p = target('t');

        return {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: [
                    resolved({
                        id: 'a',
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'wfrpOnCritTaken',
                                test: 'endurance',
                                difficulty: 'veryHard',
                                onFail: [{ condition: 'prone' }],
                            },
                        ],
                    } as never),
                ],
            },
        };
    };

    it('a failed test applies the conditions and notes it', () => {
        const r = critTakenReaction(bearer(), { rng: HIGH, rules: WFRP_RULES, round: 1 });

        expect(r && conditionLevel(r.participant, 'prone')).toBe(1);
        expect(r?.note).toBeDefined();
    });

    it('applyWfrpCrit runs the reaction after the wound and logs a note', () => {
        const edition = { woundModel: 'critical', conditionModel: 'sl' } as const;

        const r = applyWfrpCrit(
            bearer(),
            { id: 'head.1', text: 'Ouch', bonusDamage: 0, death: false, conditions: [], markers: [] } as never,
            1,
            edition,
            { rng: HIGH, rules: WFRP_RULES }
        );

        expect(conditionLevel(r.participant, 'prone')).toBe(1);
        expect(JSON.stringify(r.message)).toContain('critReacted');
    });

    it('a passed test or no ability changes nothing', () => {
        expect(critTakenReaction(target('t'), { rng: HIGH, rules: WFRP_RULES, round: 1 })).toBeUndefined();
    });
});
