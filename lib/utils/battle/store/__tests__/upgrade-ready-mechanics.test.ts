import { readFileSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveRetaliation } from '@/lib/utils/battle/attack/__tests__/helpers';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import { restoreParticipantsAt } from '@/lib/utils/battle/store/history';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import type {
    LoadedBattle,
    StoredParticipant,
} from '@/lib/utils/battle/store/types';
import { upgradeReadyMechanics } from '@/lib/utils/battle/store/upgrade-ready-mechanics';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const ROWS = JSON.parse(
    readFileSync(
        joinPath(__dirname, 'fixtures/e2-legacy/homm5-participants.json'),
        'utf8'
    )
) as StoredParticipant[];

/** A row as the module version of the battle stores it: the counter in its `ext` entry */
function stored(row: StoredParticipant, used: number): StoredParticipant {
    const state: Record<string, unknown> = { ...row.state };

    delete state.retaliationsUsed;

    return {
        ...row,
        columns: { ...row.columns, hasUsedReaction: used > 0 },
        state: {
            ...(state as unknown as StoredParticipant['state']),
            system: { key: 'd20', data: { ext: { retaliation: { used } } } },
        },
    };
}

const [HERO, UNIT] = ROWS;

const join = (row: StoredParticipant): BattleParticipant => {
    const p = joinParticipant(row, 'b1');

    return { ...p, battleData: { ...p.battleData, dormant: undefined } };
};

const place = { orderIndex: 0, isPending: false };

const rulesOf = (modules: string[], over: object = {}): Ruleset => ({
    ...DEFAULT_RULES,
    system: { key: 'homm', modules },
    ...over,
});

/** The pinned rules of a battle started with the module */
const PINNED = rulesOf(['retaliation']);

/** The same battle once the module is gone */
const AFTER: Ruleset = {
    ...rulesOf([]),
    customMechanics: {
        list: [],
        seeded: ['counterBlow'],
    },
};

const upgrade = (p: BattleParticipant, rules = PINNED) =>
    upgradeReadyMechanics(p, rules);

const hasBlow = (p: BattleParticipant) =>
    (p.battleData.resolvedAbilities ?? []).filter(
        (a) => a.source.type === 'mechanic'
    ).length;

/** The unit attacks the hero; returns the answering actions */
function swing(hero: BattleParticipant, rules: Ruleset = AFTER) {
    const unit = join(stored(UNIT, 0));

    return runAttackPhase({
        battle: {
            initiativeOrder: [unit, hero],
            currentRound: 1,
            currentTurnIndex: 0,
        },
        data: {
            attackerId: unit.basicInfo.id,
            targetId: hero.basicInfo.id,
            attackId: unit.battleData.attacks[0].id,
            d20Roll: 15,
            damageRolls: [1],
        },
        battleId: 'b1',
        userId: 'dm',
        isDM: true,
        rules,
        rng: seq(0.85),
    } as unknown as Parameters<typeof runAttackPhase>[0]);
}

const answers = (hero: BattleParticipant) =>
    swing(hero).allBattleActions.filter(
        (a) => a.actorId === hero.basicInfo.id
    );

describe('a battle started with the module', () => {
    it('gives the answer the module gave', () => {
        const unit = join(stored(UNIT, 0));

        const hero = join(stored(HERO, 0));

        const old = resolveRetaliation({
            rules: PINNED,
            participants: [unit, hero],
            attackerId: unit.basicInfo.id,
            defenderId: hero.basicInfo.id,
            attack: unit.battleData.attacks[0],
            round: 1,
            battleId: 'b1',
            rng: seq(0.85),
        });

        const [answer, ...rest] = answers(upgrade(hero));

        expect(rest).toEqual([]);
        expect(answer.actionType).toBe(old?.battleAction.actionType);
        expect(answer.actionDetails).toEqual(old?.battleAction.actionDetails);
        expect(answer.hpChanges).toEqual(old?.battleAction.hpChanges);
    });

    it('does not give a reaction spent before the update again', () => {
        const hero = upgrade(join(stored(HERO, 1)));

        expect(hero.battleData.strikeBacks).toBe(1);
        expect(answers(hero)).toEqual([]);
    });

    it('adds nothing on the next read', () => {
        const once = upgrade(join(stored(HERO, 1)));

        expect(upgrade(once)).toBe(once);
        expect(hasBlow(once)).toBe(1);
        expect(JSON.stringify(once.battleData.system)).not.toContain(
            'retaliation'
        );
    });

    it('stores the counter in the state, next to the slot it left', () => {
        const row = splitParticipant(upgrade(join(stored(HERO, 1))), place);

        expect(row.state.strikeBacks).toBe(1);
        expect(row.snapshot.battleData).not.toHaveProperty('strikeBacks');
        expect(row.snapshotHash).toBe(hashJson(row.snapshot));
        expect(join(row).battleData.strikeBacks).toBe(1);
    });

    it('keeps the counter when only the state is written', () => {
        const before = stored(HERO, 1);

        const next = splitParticipant(upgrade(join(before)), place);

        const reread = upgrade(join({ ...before, state: next.state }));

        expect(reread.battleData.strikeBacks).toBe(1);
        expect(hasBlow(reread)).toBe(1);
    });

    it.each([
        ['unused', 0, 1],
        ['spent', 1, 0],
    ])(
        'rolls back past the update to a reaction %s then',
        (_, used, given) => {
            const then = stored(HERO, used);

            // the current battle: updated, and the reaction is spent
            const now = upgrade(join(stored(HERO, 1)));

            const { participants } = restoreParticipantsAt(
                [
                    {
                        seq: 1,
                        state: {
                            scene: {
                                round: 1,
                                turnIndex: 0,
                                status: 'active',
                            },
                            participants: [
                                { columns: then.columns, state: then.state },
                            ],
                        },
                    },
                ],
                {
                    scene: { id: 'b1' },
                    participants: [now],
                    pending: [],
                } as unknown as LoadedBattle
            );

            expect(answers(upgrade(participants[0]))).toHaveLength(given);
        }
    );

    it.each([
        ['without the module', rulesOf([])],
        [
            'with the module switched off',
            rulesOf(['retaliation'], {
                actions: { ...DEFAULT_RULES.actions, retaliation: false },
            }),
        ],
        [
            'whose DM removed the given mechanic',
            rulesOf(['retaliation'], {
                customMechanics: { list: [], seeded: ['counterBlow'] },
            }),
        ],
    ])('leaves a battle %s as it is', (_, rules) => {
        const hero = join(stored(HERO, 1));

        expect(upgrade(hero, rules)).toBe(hero);
    });

    it('gives a summoned object no mechanic', () => {
        const hero = join(stored(HERO, 0));

        const object = {
            ...hero,
            battleData: { ...hero.battleData, object: { spellId: 's' } },
        } as BattleParticipant;

        expect(upgrade(object)).toBe(object);
    });
});
