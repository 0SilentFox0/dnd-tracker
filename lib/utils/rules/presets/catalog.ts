import type { AppMessageKey } from '@/lib/i18n/translate/text-ref';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { switchPayment } from '@/lib/utils/rules/magic-layers/switch-payment';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import { DEFAULT_SCALE_BOUND } from '@/lib/utils/rules/scales/ready/catalog';
import { buildReadyScale } from '@/lib/utils/rules/scales/ready/section';
import { type Scale, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import { buildStarter } from '@/lib/utils/rules/scales/starters';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { metaOf } from '@/lib/utils/rules/systems/meta';

export const RULE_PRESET_IDS = [
    'threeActions',
    'manaThreeActions',
    'darkRoad',
    'fightingSpirit',
    'windsMana',
] as const;

export type RulePresetId = (typeof RULE_PRESET_IDS)[number];

export type PresetSections = Pick<
    Ruleset,
    'actionBudgets' | 'magicLayers' | 'scales' | 'customMechanics'
>;

/** Translates the names a preset stores in the campaign */
export type PresetText = (key: AppMessageKey) => string;

export interface RulePreset {
    id: RulePresetId;
    offered(rules: Ruleset): boolean;
    /** Sections it leaves out take their defaults; scales and mechanics hold only its own entries */
    build(rules: Ruleset, t: PresetText): Partial<PresetSections>;
}

const ownsTurn = (rules: Ruleset) => !!ruleSystemOf(rules).combat.actionUses;

const spendsResource = (rules: Ruleset) =>
    !!ruleSystemOf(rules).magic.resource;

const budgets = (id: (typeof ACTION_BUDGET_PRESETS)[number]['id']) =>
    ACTION_BUDGET_PRESETS.find((p) => p.id === id)?.rules;

const layers = (patch: Partial<PresetSections['magicLayers']>) => ({
    ...MAGIC_LAYERS_DEFAULTS,
    ...patch,
});

const heroScale = (id: 'fatigue' | 'psyche', t: PresetText): Scale =>
    ScaleSchema.parse({
        ...buildStarter(
            id,
            (key) => t(`rulesBuilder.scales.${key}`),
            new Set()
        ),
        appliesTo: 'heroes',
    });

const scaleMechanic = (
    id: string,
    name: string,
    trigger: object,
    change: { scale: string; op: 'add' | 'subtract' }
): CustomMechanic =>
    CustomMechanicSchema.parse({
        id,
        name,
        enabled: true,
        appliesTo: 'heroes',
        ability: {
            id,
            name,
            trigger,
            effects: [
                { kind: 'changeScale', amount: 1, target: 'self', ...change },
            ],
        },
    });

export const RULE_PRESETS: Record<RulePresetId, RulePreset> = {
    threeActions: {
        id: 'threeActions',
        offered: ownsTurn,
        build: () => ({ actionBudgets: budgets('threeActions') }),
    },
    manaThreeActions: {
        id: 'manaThreeActions',
        offered: (rules) => ownsTurn(rules) && spendsResource(rules),
        build: () => ({
            actionBudgets: budgets('threeActionsBonusMagic'),
            magicLayers: layers({
                ...switchPayment(MAGIC_LAYERS_DEFAULTS, 'mana', {}),
                recovery: { ...MAGIC_LAYERS_DEFAULTS.recovery, perRound: 10 },
            }),
        }),
    },
    darkRoad: {
        id: 'darkRoad',
        offered: (rules) => ownsTurn(rules) && spendsResource(rules),
        build: (_, t) => ({
            magicLayers: layers(
                switchPayment(MAGIC_LAYERS_DEFAULTS, 'health', {})
            ),
            scales: {
                list: [heroScale('fatigue', t), heroScale('psyche', t)],
            },
            customMechanics: {
                list: [
                    scaleMechanic(
                        'dark-road-fatigue',
                        t('rulePresets.mechanics.fatigue'),
                        { event: 'battleStart' },
                        { scale: 'fatigue', op: 'add' }
                    ),
                    scaleMechanic(
                        'dark-road-psyche',
                        t('rulePresets.mechanics.psyche'),
                        { event: 'kill', role: 'victimSide' },
                        { scale: 'psyche', op: 'subtract' }
                    ),
                ],
            },
        }),
    },
    fightingSpirit: {
        id: 'fightingSpirit',
        offered: (rules) =>
            ownsTurn(rules) &&
            !metaOf(rules.system.key)?.preset?.mechanics?.includes('courage'),
        build: (rules) => {
            const scales = {
                list: [buildReadyScale('courage', DEFAULT_SCALE_BOUND, [])],
            };

            return {
                scales,
                customMechanics: {
                    list: (['courage', 'panic', 'counterBlow'] as const).map(
                        (id) => READY_MECHANICS[id].build({ ...rules, scales })
                    ),
                },
            };
        },
    },
    windsMana: {
        id: 'windsMana',
        offered: (rules) => !!ruleSystemOf(rules).magic.spellWeight,
        build: (rules) => ({
            magicLayers: layers({
                ...switchPayment(MAGIC_LAYERS_DEFAULTS, 'mana', {
                    weighing: ruleSystemOf(rules).magic.spellWeight,
                }),
                shortfall: 'health',
            }),
        }),
    },
};

export function offeredPresets(rules: Ruleset): RulePreset[] {
    return RULE_PRESET_IDS.map((id) => RULE_PRESETS[id]).filter((p) =>
        p.offered(rules)
    );
}
