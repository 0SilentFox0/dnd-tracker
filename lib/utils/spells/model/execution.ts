import type {
    BattleMapEffect,
    WorldTravelEffect,
} from '@/lib/utils/spells/model/fields/map-effects';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/fields/utility-effects';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';

export const SPELL_EXECUTION_MODES = ['native', 'manual', 'utility'] as const;

export type SpellExecutionMode = (typeof SPELL_EXECUTION_MODES)[number];

export function isUtilitySpell(spell: {
    executionMode?: string | null;
}): boolean {
    return spell.executionMode === 'utility';
}

/** A rename cannot accidentally enable a descriptive imported spell. */
export function assertManualActivation(
    current: string | null | undefined,
    update: Record<string, unknown>
): void {
    if (current !== 'manual' || update.executionMode !== 'native') return;

    for (const field of [
        'cost',
        'dice',
        'targeting',
        'resolution',
        'spellEffects',
    ]) {
        if (update[field] === undefined)
            throw new Error(
                'Automatic activation requires the full spell mechanics to be set explicitly'
            );
    }
}

export function sheetEffectOf(
    def: Pick<SpellDefinition, 'effects'>
): SheetEffectSpellEffect | undefined {
    return def.effects.find(
        (e): e is SheetEffectSpellEffect => e.kind === 'sheetEffect'
    );
}

const MAX_SHEET_TARGETS = 20;

export function sheetTargetLimit(targeting: SpellDefinition['targeting']): number {
    if (targeting.kind === 'allAllies') return MAX_SHEET_TARGETS;

    if ('maxTargets' in targeting)
        return typeof targeting.maxTargets === 'number'
            ? targeting.maxTargets
            : MAX_SHEET_TARGETS;

    return 1;
}

export function asksDm(def: Pick<SpellDefinition, 'effects'>): boolean {
    return def.effects.some((e) => e.kind === 'askDm');
}

export const BATTLE_MAP_KINDS: readonly string[] = [
    'revealFog',
    'remoteSensor',
    'showTokens',
    'setWeather',
    'disperseZones',
];

export function battleMapEffectsOf(
    def: Pick<SpellDefinition, 'effects'>,
    optionIndex?: number
): BattleMapEffect[] {
    const isMap = (e: { kind: string }): e is BattleMapEffect =>
        BATTLE_MAP_KINDS.includes(e.kind);

    return def.effects.flatMap((e) => {
        if (e.kind !== 'chooseOne') return isMap(e) ? [e] : [];

        const option = optionIndex === undefined ? undefined : e.options[optionIndex];

        return option && isMap(option) ? [option] : [];
    });
}

export function anyBattleMapEffectsOf(
    def: Pick<SpellDefinition, 'effects'>
): BattleMapEffect[] {
    return def.effects.flatMap((e) =>
        e.kind === 'chooseOne'
            ? e.options.flatMap((o) =>
                  BATTLE_MAP_KINDS.includes(o.kind) ? [o as BattleMapEffect] : []
              )
            : battleMapEffectsOf({ effects: [e] })
    );
}

export function worldTravelOf(
    def: Pick<SpellDefinition, 'effects'>
): WorldTravelEffect | undefined {
    return def.effects.find(
        (e): e is WorldTravelEffect => e.kind === 'worldTravel'
    );
}

export function castableOutOfCombat(spell: {
    executionMode?: string | null;
    definition?: Pick<SpellDefinition, 'effects'> | null;
    spellEffects?: unknown;
}): boolean {
    if (isUtilitySpell(spell)) return true;

    const effects = spell.definition?.effects ?? spell.spellEffects;

    return (
        Array.isArray(effects) &&
        effects.some((e) => (e as { kind?: string })?.kind === 'worldTravel')
    );
}
