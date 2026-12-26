import { spellCast } from '@/systems/d20/server/compendium/adapters/spell-cast';
import { deriveSpell } from '@/systems/d20/server/compendium/adapters/spell-derive';
import { derivedTranslator } from '@/systems/d20/server/compendium/derived-text';

const base = {
    name: 'Synthetic Spell',
    source: 'Test',
    level: 1,
    school: 'N',
    time: [{ number: 1, unit: 'action' }],
    range: { type: 'point', distance: { type: 'touch' } },
    duration: [{ type: 'instant' }],
};

export function spellRow(
    entries: string[],
    extra: Record<string, unknown> = {},
    higher = ''
) {
    const row = { ...base, ...extra, entries };

    const text = entries.join(' ').replace(/\{@\w+ ([^}|]*)[^}]*\}/g, '$1');

    return deriveSpell(row, text, higher, spellCast(row), derivedTranslator());
}
