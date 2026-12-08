import { MAX_SPELL_LEVEL } from '@/lib/constants/spells';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import {
    type AbilityFlowSummary,
    seg,
    type Segment,
} from '@/lib/utils/abilities/segments';
import { spellDiceLabel } from '@/lib/utils/spells/card-model';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type {
    SpellDefinition,
    SpellResolution,
    SpellTargeting,
} from '@/lib/utils/spells/model/schema';
import type { Spell } from '@/types/spells';

export type SpellFlowCategory = 'conditions' | 'zone' | 'summon' | 'movement';

export type SpellFlowStep =
    | { kind: 'targeting'; targeting: SpellTargeting }
    | { kind: 'resolution'; resolution: SpellResolution }
    | { kind: 'dice'; dice: string; damage: boolean }
    | { kind: 'upcast'; dice: string | null; targets: number | null };

export interface SpellFlowEffect {
    summary: AbilityFlowSummary;
    damage: boolean;
}

export interface SpellFlowModel {
    mode: 'rules' | 'none';
    reaction: boolean;
    trigger: AbilityFlowSummary;
    steps: SpellFlowStep[];
    effects: SpellFlowEffect[];
    split:
        | { kind: 'save'; onSuccess: 'half' | 'none' }
        | { kind: 'attack'; halfOnMiss: boolean }
        | null;
    empty: SpellFlowCategory[];
    upcast: { levels: number[]; dice: string[] } | null;
}

const CATEGORY_KINDS: Record<SpellFlowCategory, readonly string[]> = {
    conditions: ['applyCondition', 'charm', 'suppressConditions'],
    zone: ['anchoredZone', 'createTerrain'],
    summon: [
        'summonUnit',
        'summonGroup',
        'summonInline',
        'moveSummon',
        'phantom',
    ],
    movement: ['push', 'pull', 'moveTo', 'teleportTo', 'moveSelf', 'teleportSelf'],
};

const DAMAGE_KINDS = new Set(['dealDamage', 'dot']);

const HEAL_KINDS = new Set(['heal', 'hot']);

const UPCAST_COLUMNS = 4;

const line = (then: Segment[]): AbilityFlowSummary => ({
    when: [],
    if: [],
    then: [then],
    limits: [],
});

function whenOf(def: SpellDefinition): Segment[] {
    if (def.cost !== 'reaction')
        return [seg('summary.spell.cast', { cost: def.cost })];

    if (def.casting?.trigger)
        return [seg('summary.text', { value: def.casting.trigger })];

    if (def.casting?.reactionOn)
        return [
            seg(`triggers.reaction.options.on.${def.casting.reactionOn.on}`),
        ];

    return [seg('triggers.reaction.label')];
}

function ifOf(res: SpellResolution): Segment[] {
    if (res.kind === 'save')
        return [
            seg('summary.spell.ifSave', {
                ability: seg(`options.abilities.${res.ability}`),
            }),
        ];

    if (res.kind === 'attack') return [seg('summary.spell.ifAttack')];

    if (res.kind === 'systemTest')
        return [seg('summary.spell.ifTest', { test: res.test })];

    return [];
}

function splitOf(res: SpellResolution): SpellFlowModel['split'] {
    if (res.kind === 'save') return { kind: 'save', onSuccess: res.onSuccess };

    if (res.kind === 'attack')
        return { kind: 'attack', halfOnMiss: res.halfOnMiss === true };

    return null;
}

function upcastOf(
    def: SpellDefinition,
    level: number
): SpellFlowModel['upcast'] {
    if (level < 1 || !def.upcastDice || def.dice <= 0) return null;

    const per = def.upcastDice;

    const levels = Array.from(
        { length: Math.min(UPCAST_COLUMNS, MAX_SPELL_LEVEL - level + 1) },
        (_, i) => level + i
    );

    return {
        levels,
        dice: levels.map(
            (l) => spellDiceLabel(def, def.dice + per * (l - level)) ?? ''
        ),
    };
}

export function spellFlowModel(spell: Spell): SpellFlowModel {
    const def = readSpellDefinition(spell);

    const kinds = def.effects.map((e) => e.kind as string);

    const heals = kinds.some((k) => HEAL_KINDS.has(k));

    const dice = spellDiceLabel(def);

    const none =
        def.executionMode === 'manual' ||
        (def.effects.length === 0 && def.dice === 0);

    return {
        mode: none ? 'none' : 'rules',
        reaction: def.cost === 'reaction',
        trigger: {
            when: whenOf(def),
            if: ifOf(def.resolution),
            then: [],
            limits: [],
        },
        steps: [
            { kind: 'targeting', targeting: def.targeting },
            { kind: 'resolution', resolution: def.resolution },
            ...(dice ? [{ kind: 'dice' as const, dice, damage: !heals }] : []),
            ...(def.upcastDice || def.upcastTargets
                ? [
                      {
                          kind: 'upcast' as const,
                          dice: def.upcastDice
                              ? spellDiceLabel(def, def.upcastDice)
                              : null,
                          targets: def.upcastTargets ?? null,
                      },
                  ]
                : []),
        ],
        effects: def.effects.map((e) => ({
            summary: line(describeEffect(e)),
            damage: DAMAGE_KINDS.has(e.kind),
        })),
        split: splitOf(def.resolution),
        empty: (Object.keys(CATEGORY_KINDS) as SpellFlowCategory[]).filter(
            (c) => !kinds.some((k) => CATEGORY_KINDS[c].includes(k))
        ),
        upcast: upcastOf(def, spell.level),
    };
}
