import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { runtimeTranslator } from '@/lib/i18n/translate/runtime-translator';
import { formatText } from '@/lib/i18n/translate/text-ref';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    resolveDowned,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Ability } from '@/lib/utils/abilities/schema';
import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';
import {
    hasOpenChecks,
    MAX_PENDING_CHECKS,
    openChecksOf,
} from '@/lib/utils/battle/checks/queue';
import { resolveCheck } from '@/lib/utils/battle/checks/resolve';
import { signed } from '@/lib/utils/common/format/format';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SpellDefinitionSchema } from '@/lib/utils/spells/model/schema';
import enLog from '@/messages/en/abilityText.json';
import enBattle from '@/messages/en/battle.json';
import ukLog from '@/messages/uk/abilityText.json';
import ukBattle from '@/messages/uk/battle.json';
import type { TextRef } from '@/types/text';

type CheckOver = Record<string, unknown>;

const checkEffect = (over: CheckOver = {}) =>
    ({
        kind: 'check',
        dice: '1d10',
        bonus: 2,
        atLeast: 11,
        success: [{ kind: 'heal', amount: 5 }],
        failure: [
            { kind: 'dealDamage', amount: 3, damageType: 'psychic' },
        ],
        ...over,
    }) as unknown as Ability['effects'][number];

const ability = (
    over: CheckOver = {},
    rest: Partial<Ability> = {},
    source: Parameters<typeof resolved>[1] = {}
) =>
    resolved(
        {
            trigger: { event: 'turnStart' },
            effects: [checkEffect(over)],
            ...rest,
        },
        source
    );

const ctx = {
    round: 1,
    rng: () => {
        throw new Error('silent roll');
    },
    rules: DEFAULT_RULES,
};

const queued = (check = ability(), over = {}) =>
    runAbilities(
        [makeParticipant({ id: 'a', hp: 10, abilities: [check] })],
        { type: 'turnStart', actorId: 'a' },
        { ...ctx, ...over }
    ).participants;

const answer = (ps: ReturnType<typeof queued>, d10: number, id = 'a') => {
    const roller = ps.find((p) => p.basicInfo.id === id)!;

    return resolveCheck(ps, id, openChecksOf(roller)[0].id, [d10], ctx, {
        auto: false,
    });
};

const keys = (messages: unknown[]) =>
    messages.map((m) => (m as { message: string }).message);

describe('check effect', () => {
    it('waits for a person instead of rolling', () => {
        const [a] = queued();

        expect(a.combatStats.currentHp).toBe(10);
        expect(openChecksOf(a)).toHaveLength(1);
        expect(openChecksOf(a)[0]).toMatchObject({
            ownerId: 'a',
            dice: '1d10',
            bonus: 2,
            atLeast: 11,
            depth: 0,
        });
        expect(openChecksOf(a)[0]).not.toHaveProperty('fallback');
    });

    it.each([
        [9, 15, 'abilityText.log.checkSuccess'],
        [8, 7, 'abilityText.log.checkFail'],
    ])('a roll of %i leaves %i hp', (d10, hp, line) => {
        const r = answer(queued(), d10);

        const [a] = r.participants;

        expect(a.combatStats.currentHp).toBe(hp);
        expect(openChecksOf(a)).toHaveLength(0);
        expect(r.messages[0]).toMatchObject({
            message: line,
            params: { roll: d10, bonus: 2, total: d10 + 2, atLeast: 11 },
        });
        expect(
            (r.messages[0] as { params: object }).params
        ).not.toHaveProperty('auto');
    });

    it('rolls at once when the ability says auto', () => {
        const r = runAbilities(
            [
                makeParticipant({
                    id: 'a',
                    hp: 10,
                    abilities: [ability({}, { rolls: 'auto' })],
                }),
            ],
            { type: 'turnStart', actorId: 'a' },
            { ...ctx, rng: seq(0.85) }
        );

        expect(r.participants[0].combatStats.currentHp).toBe(15);
        expect(hasOpenChecks(r.participants)).toBe(false);
        expect(r.messages[0]).toMatchObject({ params: { auto: 'yes' } });
    });

    it('rolls at once through ctx.rollCheck', () => {
        const [a] = queued(ability(), { rollCheck: () => [9] });

        expect(a.combatStats.currentHp).toBe(15);
        expect(openChecksOf(a)).toHaveLength(0);
    });

    it('queues on the target with its bonus and the owner threshold', () => {
        const owner = makeParticipant({
            id: 'a',
            level: 5,
            abilities: [
                ability(
                    {
                        target: 'eventTarget',
                        bonus: { formula: 'hero_level' },
                        atLeast: { formula: 'hero_level + 6' },
                    },
                    { trigger: { event: 'hit', role: 'attacker' } }
                ),
            ],
        });

        const target = makeParticipant({ id: 'b', level: 2 });

        const [a, b] = runAbilities(
            [owner, target],
            {
                type: 'hit',
                actorId: 'a',
                targetId: 'b',
                attackKind: 'melee',
                crit: false,
                damage: 1,
            } as never,
            ctx
        ).participants;

        expect(openChecksOf(a)).toHaveLength(0);
        expect(openChecksOf(b)[0]).toMatchObject({
            ownerId: 'a',
            bonus: 2,
            atLeast: 11,
        });
    });

    it('a failure without a branch only writes its line', () => {
        const r = answer(queued(ability({ failure: undefined })), 1);

        expect(r.participants[0].combatStats.currentHp).toBe(10);
        expect(keys(r.messages)).toEqual(['abilityText.log.checkFail']);
    });

    it('drops the queue of whoever falls, so nothing returns on revival', () => {
        const [a] = queued();

        const down = {
            ...a,
            combatStats: {
                ...a.combatStats,
                currentHp: 0,
                status: CombatStatus.UNCONSCIOUS,
            },
        };

        expect(hasOpenChecks([down])).toBe(false);

        const settled = resolveDowned(
            [down],
            { victimId: 'a', actorId: null },
            ctx
        ).participants;

        expect(settled[0].battleData.pendingChecks).toBeUndefined();
    });

    it('a branch that kills the roller leaves no entry behind', () => {
        const ps = queued(
            ability({
                failure: [
                    { kind: 'dealDamage', amount: 50, damageType: 'psychic' },
                ],
            })
        );

        const twice = runAbilities(
            ps,
            { type: 'turnStart', actorId: 'a' },
            ctx
        ).participants;

        expect(openChecksOf(twice[0])).toHaveLength(2);

        const [a] = answer(twice, 1).participants;

        expect(a.battleData.pendingChecks).toBeUndefined();
    });

    it('a branch event reaches damageTaken but opens no second check', () => {
        const onDamage = resolved(
            {
                trigger: { event: 'damageTaken', role: 'target' },
                effects: [checkEffect()],
            },
            { id: 's2' }
        );

        const note = resolved(
            {
                trigger: { event: 'damageTaken', role: 'target' },
                effects: [{ kind: 'heal', amount: 1 }],
            },
            { id: 's3' }
        );

        const ps = runAbilities(
            [
                makeParticipant({
                    id: 'a',
                    hp: 10,
                    abilities: [ability(), onDamage, note],
                }),
            ],
            { type: 'turnStart', actorId: 'a' },
            ctx
        ).participants;

        const [a] = answer(ps, 1).participants;

        expect(a.combatStats.currentHp).toBe(8);
        expect(openChecksOf(a)).toHaveLength(0);
    });

    it('an outside event still opens the damageTaken check', () => {
        const hurt = resolved(
            {
                trigger: { event: 'turnStart' },
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: 1,
                        damageType: 'psychic',
                    },
                ],
            },
            { id: 's2' }
        );

        const [a] = runAbilities(
            [
                makeParticipant({
                    id: 'a',
                    abilities: [
                        hurt,
                        ability({}, { trigger: { event: 'damageTaken', role: 'target' } }),
                    ],
                }),
            ],
            { type: 'turnStart', actorId: 'a' },
            ctx
        ).participants;

        expect(openChecksOf(a)[0]).toMatchObject({ depth: 1 });
    });

    it('does not add past the limit and says so', () => {
        let ps = queued();

        for (let i = 1; i < MAX_PENDING_CHECKS; i++)
            ps = runAbilities(
                ps,
                { type: 'turnStart', actorId: 'a' },
                ctx
            ).participants;

        const over = runAbilities(
            ps,
            { type: 'turnStart', actorId: 'a' },
            ctx
        );

        expect(openChecksOf(over.participants[0])).toHaveLength(
            MAX_PENDING_CHECKS
        );
        expect(keys(over.messages)).toEqual(['abilityText.log.checkQueueFull']);
        expect(
            new Set(openChecksOf(over.participants[0]).map((c) => c.id)).size
        ).toBe(MAX_PENDING_CHECKS);
    });

    it('keeps the ability for an effect source that may vanish', () => {
        const check = ability({}, {}, { type: 'effect', id: 'e1' });

        const ps = queued(check);

        const stripped = ps.map((p) => ({
            ...p,
            battleData: { ...p.battleData, resolvedAbilities: [] },
        }));

        expect(answer(stripped, 9).participants[0].combatStats.currentHp).toBe(
            15
        );
    });

    it('ignores an unknown entry', () => {
        const ps = queued();

        const r = resolveCheck(ps, 'a', 'nope', [9], ctx, { auto: false });

        expect(r.participants).toBe(ps);
        expect(r.messages).toEqual([]);
    });
});

describe('check schema', () => {
    const base = { id: 'x', name: 'x', effects: [checkEffect()] };

    const issues = (raw: unknown) =>
        AbilitySchema.safeParse(raw).error?.issues.map((i) => i.message);

    it.each([
        [{ event: 'attack', phase: 'before', role: 'attacker' }],
        [{ event: 'reaction', on: 'hitAgainst' }],
        [{ event: 'lethalDamage' }],
        [{ event: 'passive' }],
    ])('rejects the trigger %o', (trigger) => {
        expect(issues({ ...base, trigger })).toContain(
            'abilities.validation.checkTrigger'
        );
    });

    it('allows only auto at the end of a turn', () => {
        const trigger = { event: 'turnEnd' };

        expect(issues({ ...base, trigger })).toContain(
            'abilities.validation.checkAutoOnly'
        );
        expect(
            AbilitySchema.safeParse({ ...base, trigger, rolls: 'auto' })
                .success
        ).toBe(true);
    });

    it.each([
        ['top level', checkEffect()],
        [
            'inside when',
            {
                kind: 'when',
                if: { type: 'selfHpBelow', percent: 50 },
                then: [checkEffect()],
            },
        ],
    ])('a spell rejects a check %s', (_, effect) => {
        const parsed = SpellDefinitionSchema.shape.effects.safeParse([effect]);

        expect(parsed.success).toBe(false);
    });
});

describe('check line with a negative bonus', () => {
    it.each([
        ['en', enLog, enBattle, '1 - 1 = 0 against 11', 'Bonus -1'],
        ['uk', ukLog, ukBattle, '1 - 1 = 0 проти 11', 'Бонус -1'],
    ] as const)('%s', (locale, logText, battleText, line, inWindow) => {
        const t = runtimeTranslator({
            locale,
            messages: { abilityText: logText, battle: battleText },
        });

        const ref = answer(queued(ability({ bonus: -1 })), 1)
            .messages[0] as TextRef;

        expect(ref.message).toBe('abilityText.log.checkFailMinus');
        expect(formatText(t, ref)).toContain(line);
        // entries written before keep their key and their number
        expect(
            formatText(t, {
                message: 'abilityText.log.checkFail',
                params: { ...ref.params, bonus: -1 },
            })
        ).toContain('1 + -1 = 0');
        expect(t('battle.checkRoll.bonus', { bonus: signed(-1) })).toBe(
            inWindow
        );
    });
});
