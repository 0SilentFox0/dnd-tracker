import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import type { SheetEffectSpellEffect } from '@/lib/utils/spells/model/utility-effects';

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
