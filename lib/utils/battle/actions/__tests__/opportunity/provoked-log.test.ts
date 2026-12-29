import { describe, expect, it } from 'vitest';

import { SWORD } from '../../../attack/__tests__/counter-blow/kit';
import { at, CLUB, critOf, data, MapFight, presetRules, seated } from './kit';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { withoutSecretNumbers } from '@/lib/utils/battle/view/redaction/log-secrets';
import { CustomMechanicSchema } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_SCALES } from '@/lib/utils/rules/scales/ready/catalog';
import { type Scale, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { CRITICAL_FAIL_EFFECTS } from '@/systems/d20/rules/crit/attack-table';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

const PROVOKES = CRITICAL_FAIL_EFFECTS.filter(
    (e) => e.effect.type === 'provoke_opportunity_attack'
).map((e) => e.id);

const doom: Scale = ScaleSchema.parse({
    ...READY_SCALES.courage.build(3),
    ready: undefined,
    id: 'doom',
    name: 'Doom',
    visibleTo: 'dm',
});

function rulesWith(effect: object): Ruleset {
    const rules = presetRules('dnd5e');

    return {
        ...rules,
        scales: { list: [doom], seeded: [] },
        customMechanics: {
            list: [
                CustomMechanicSchema.parse({
                    id: 'm',
                    name: 'm',
                    enabled: true,
                    appliesTo: 'all',
                    ability: {
                        id: 'm',
                        name: 'm',
                        rolls: 'auto',
                        trigger: { event: 'opportunity', on: 'critical' },
                        effects: [{ ...effect, target: 'eventTarget' }],
                    },
                }),
            ],
        },
    };
}

/** `a` misses `d` critically with the provoking effect */
async function provoke(rules: Ruleset) {
    for (let seed = 1; seed <= 300; seed++) {
        const f = new MapFight(
            rules,
            [
                seated(rules, {
                    id: 'a',
                    hero: true,
                    hp: 200,
                    at: at(2, 2),
                    attacks: [SWORD],
                    change: data({
                        scales: { doom: { value: 2, min: 0, max: 3 } },
                    }),
                }),
                seated(rules, {
                    id: 'd',
                    enemy: true,
                    hp: 200,
                    at: at(2, 3),
                    attacks: [CLUB],
                }),
            ],
            undefined,
            seed
        );

        await f.attack({ attackerId: 'a', targetIds: ['d'], d20Roll: 1 });

        const [event] = f.steps[0].events;

        const crit = critOf(event);

        if (crit && PROVOKES.includes(crit.id)) return { f, event };
    }

    throw new Error('no seed provokes');
}

const logOf = (event: { details?: unknown }) =>
    (event.details as { log: LogLine[] }).log;

const keysOf = (log: LogLine[]) =>
    log.map((l) => (typeof l === 'string' ? l : l.message));

describe('a mechanic on a provoking critical', () => {
    it('leaves its damage in the log and the HP changes of the attack', async () => {
        const { f, event } = await provoke(
            rulesWith({ kind: 'dealDamage', amount: 7, damageType: 'fire' })
        );

        expect(f.steps[0].events).toHaveLength(1);
        expect(f.get('a').combatStats.currentHp).toBe(193);
        expect(event.hpChanges).toEqual([
            expect.objectContaining({
                participantId: 'a',
                oldHp: 200,
                newHp: 193,
            }),
        ]);
        expect(keysOf(logOf(event))).toContainEqual(
            expect.stringMatching(/^abilityText\.log\./)
        );
    });

    it('leaves a line for a silent change of state', async () => {
        const { event } = await provoke(
            rulesWith({
                kind: 'applyCondition',
                condition: 'prone',
                duration: { rounds: 1 },
            })
        );

        expect(keysOf(logOf(event))).toContainEqual(
            'battleActions.condition.appliedTimed'
        );
    });

    it('keeps the numbers of a DM-only scale from a player', async () => {
        const { f, event } = await provoke(
            rulesWith({
                kind: 'changeScale',
                scale: 'doom',
                op: 'add',
                amount: -1,
            })
        );

        const { line } = withoutSecretNumbers(
            event as unknown as BattleAction,
            f.ctx.participants,
            (p) => p.basicInfo.id === 'a'
        );

        const keys = keysOf(logOf(event).map(line));

        expect(keys).toContain('abilityText.log.changeScaleSecret');
        expect(keys).not.toContain('abilityText.log.changeScale');
        expect(keys).not.toContain('abilityText.log.changeScaleBy');
    });
});
