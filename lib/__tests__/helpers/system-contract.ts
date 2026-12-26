import { expect } from 'vitest';

import type { SystemUi } from '@/components/systems/types';
import { AttackType } from '@/lib/constants/battle';
import { CHARACTER_SYSTEM_COLUMNS } from '@/lib/constants/stat-columns';
import type { SystemServer } from '@/lib/server/systems/types';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { NO_ACTION_ECONOMY } from '@/lib/utils/battle/actions/access';
import { noActions, noReactions } from '@/lib/utils/battle/actions/none';
import { noHitModel } from '@/lib/utils/battle/balance/hit-model';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems';
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';
import { isSkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { BattleAttack } from '@/types/battle';

const FLAGS = ['attacks', 'items', 'inventory'] as const;

const STRIKE: BattleAttack = {
    id: 'strike',
    name: 'Strike',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d4',
    damageType: 'piercing',
};

/** A base judged on the client says itself what each face of its die does, and as the server says it */
function assertPrediction({ combat }: RuleSystemDefinition) {
    if (combat.judge !== 'client') return;

    const { predictRoll } = combat;

    expect(predictRoll, 'a client-judged base predicts its roll').toBeDefined();

    const [attacker, target] = ['a', 't'].map((id) =>
        createMockParticipant({
            basicInfo: { ...createMockParticipant().basicInfo, id },
        })
    );

    const attack = attacker.battleData.attacks[0] ?? STRIKE;

    const order = [attacker, target];

    for (let die = 1; die <= combat.dice; die++) {
        const server = combat.resolveAttack({
            attacker,
            target,
            attack,
            participants: order,
            rules: DEFAULT_RULES,
            rng: () => 0.5,
            manualRoll: die,
        });

        const predicted = predictRoll?.({
            attacker,
            target,
            attack,
            order,
            round: 1,
            rules: DEFAULT_RULES,
            roll: { die, mode: 'normal' },
        });

        expect([die, predicted === 'hit' || predicted === 'crit']).toEqual([
            die,
            server.isHit,
        ]);
    }
}

/** The core cannot read a record, so each part has to survive a damaged one by itself */
function assertAdditions({ participant }: RuleSystemDefinition) {
    const parts = participant?.persistAdded ?? [];

    const resources = { hp: 3 };

    const idle = { participant: createMockParticipant(), rules: DEFAULT_RULES };

    expect(new Set(parts.map((p) => p.key)).size).toBe(parts.length);

    for (const part of parts)
        for (const record of [undefined, null, 7, 'x', [1], { given: 'x' }])
            for (const next of [
                part.add(idle, { resources, record }),
                part.takeBack({ resources, record }),
            ])
                expect(next, part.key).toEqual({ resources });
}

export function assertSystemContract(
    meta: SystemMeta,
    definition: RuleSystemDefinition,
    ui: SystemUi,
    server: SystemServer
): void {
    expect(meta.module).toMatch(/^[a-z0-9]+$/);
    expect(meta.keys.length).toBeGreaterThan(0);
    expect(new Set(meta.keys).size).toBe(meta.keys.length);
    expect(meta.keys).toContain(definition.key);

    if (meta.kind === undefined || meta.kind === 'base') {
        expect(['ft', 'yd']).toContain(meta.distance?.unit);
        expect(meta.distance?.perCell).toBeGreaterThan(0);
        expect(
            meta.vocabTokens?.filter((t) => t.trim()).length,
            `${meta.module}.vocabTokens`
        ).toBeGreaterThan(0);
    }

    expect([true, undefined]).toContain(definition.progression.levels);

    const { logLines = {}, ...hpLabel } = definition.progression.hpLabel;

    for (const [from, to] of Object.entries(logLines))
        expect(to, `hpLabel.logLines.${from}`).toMatch(/^\w+(\.\w+)+$/);
    expect(Object.keys(hpLabel).sort()).toEqual([
        'buffHint',
        'chip',
        'debuffHint',
        'edit',
        'logChange',
        'prefix',
        'revive',
        'scale',
    ]);
    expect(typeof definition.progression.maxHp).toBe('function');
    for (const flag of FLAGS) expect(typeof definition[flag]).toBe('boolean');
    expect(Array.isArray(definition.stats?.columns ?? [])).toBe(true);
    for (const part of definition.stats?.columns ?? [])
        for (const column of part.owns)
            expect(CHARACTER_SYSTEM_COLUMNS).toContain(column);

    const owned = (definition.stats?.columns ?? []).flatMap(
        (part) => part.owns
    );

    expect(new Set(owned).size).toBe(owned.length);

    for (const { id } of definition.sheet?.skills ?? [])
        expect(isSkillKey(id), `skill ${id} is in the module vocab`).toBe(true);

    expect([true, undefined]).toContain(definition.identity?.alignments);
    expect(
        !!server.heroRoles?.length,
        'a caption and a reader of the hero role come together'
    ).toBe(!!definition.identity?.role);
    expect(!!definition.rest.apply).toBe(!!definition.rest.kinds?.length);
    expect(
        !!definition.rest.kinds?.length || !!definition.rest.onSession,
        'spent uses return with a rest or with a session'
    ).toBe(true);
    expect(typeof definition.sheetTest.accepts).toBe('function');
    expect(typeof definition.sheetTest.roll).toBe('function');

    const { characteristics, combat } = definition;

    const actions = combat.actions ?? noActions;

    const reactions = combat.reactions ?? noReactions;

    const actionEconomy = combat.actionEconomy ?? NO_ACTION_ECONOMY;

    const hitModel = combat.hitModel ?? noHitModel;

    expect(characteristics.isEmpty(null)).toBe(true);
    expect(characteristics.isEmpty(undefined)).toBe(true);
    expect(typeof characteristics.sheetBlock).toBe('function');

    const defaults = characteristics.defaults();

    expect(defaults === undefined || typeof defaults === 'object').toBe(true);

    if (characteristics.persisted)
        expect(server.schemas.characteristics).toBeDefined();
    else expect(defaults).toBeUndefined();

    expect(['client', 'server']).toContain(combat.judge);
    expect(combat.dice).toBeGreaterThan(1);
    expect(typeof actionEconomy.bonusAction).toBe('boolean');
    expect(typeof actionEconomy.reaction).toBe('boolean');

    expect(typeof combat.resolveAttack).toBe('function');
    expect(typeof combat.abortedRoll).toBe('function');

    assertPrediction(definition);

    for (const hook of [combat.initiative, combat.tieBreak, combat.damage])
        expect(typeof hook).toBe('function');

    expect(hitModel.refHit).toBeGreaterThan(0);

    for (const hook of [
        actions.enabled,
        actions.available,
        actions.run,
        actions.move,
        reactions.blocker,
    ])
        expect(typeof hook).toBe('function');

    expect(typeof actions.catalog).toBe('object');

    expect(typeof definition.conditionSet?.apply).toBe('function');
    expect(typeof definition.conditionSet?.effectInput).toBe('function');

    expect([true, false, undefined]).toContain(definition.spells);
    expect([true, undefined]).toContain(definition.lineage);

    if (definition.magic) {
        expect(typeof definition.magic.saveDc).toBe('function');
        expect(typeof definition.magic.upcast.steps).toBe('function');
    }

    if (definition.conditions)
        expect(definition.conditions.catalog.length).toBeGreaterThan(0);

    for (const component of [
        ui.HeroStats,
        ui.StatsTab,
        ui.RollDialogBody,
        ui.StatsFields,
        ui.UnitStatsFields,
    ])
        expect(typeof component).toBe('function');

    if (definition.ext?.downtime) expect(ui.DowntimeTab).toBeDefined();

    if (definition.creation || server.drafts)
        expect(ui.DraftForm).toBeDefined();

    expect(typeof server.schemas).toBe('object');

    assertAdditions(definition);

    if (server.ai?.heroSelect) expect(server.ai.hero).toBeDefined();

    expect(
        !!server.hero,
        'the server half of a hero build comes together with the rules half'
    ).toBe(!!definition.heroBuild);

    if (ui.hero) expect(definition.heroBuild).toBeDefined();

    expect(
        !!server.compendium,
        'the flag of the compendium import comes together with its adapters'
    ).toBe(!!definition.compendium);
}
