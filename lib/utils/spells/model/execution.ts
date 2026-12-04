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
