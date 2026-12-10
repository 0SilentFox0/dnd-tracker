import type { TemplateRow } from './content';

const BRIEF_BODY = 200;

const clip = (text: string, max: number) => {
    const flat = text.replace(/\s+/g, ' ').trim();

    return flat.length > max ? `${flat.slice(0, max).trimEnd()}...` : flat;
};

/** SRD descriptions start with a "Level 1 Abjuration · Casting Time: ... · Classes: X" header paragraph. */
export function splitSpellDescription(description: string): { header: string; body: string } {
    const [first, ...rest] = description.split(/\n\s*\n/);

    return first.includes(' · ') && /^Level |^Cantrip/.test(first)
        ? { header: first, body: rest.join(' ') }
        : { header: '', body: description };
}

export function spellBrief(row: TemplateRow): string {
    const { header, body } = splitSpellDescription(String(row.description ?? ''));

    const lists = Array.isArray(row.lists) ? (row.lists as string[]).join(', ') : '';

    const classes = /Classes: ([^·]+)/.exec(header)?.[1]?.trim() ?? lists;

    const parts = [
        `L${row.level ?? '?'}`,
        row.groupId ? String(row.groupId) : '',
        classes ? `classes: ${classes}` : '',
        row.concentration ? 'concentration' : '',
        row.ritual ? 'ritual' : '',
    ].filter(Boolean);

    return `${parts.join(', ')}. ${clip(body, BRIEF_BODY)}`;
}

interface Ability {
    id?: string;
    name?: string;
    description?: string;
}

export function unitBrief(row: TemplateRow): string {
    const abilities = (row.abilities as Ability[] | undefined) ?? [];

    const statblock = abilities
        .find((a) => a.id === 'statblock')
        ?.description?.split('\n')[0];

    const creatureType = (row.statblock as { creatureType?: string } | undefined)?.creatureType;

    const attacks = ((row.attacks as { name?: string }[] | undefined) ?? [])
        .map((a) => a.name)
        .filter(Boolean)
        .slice(0, 3);

    const traits = abilities
        .filter((a) => a.id !== 'statblock')
        .map((a) => a.name)
        .filter(Boolean)
        .slice(0, 4);

    const parts = [
        statblock ?? creatureType ?? '',
        row.raceId ? `race: ${row.raceId}` : '',
        row.cr !== undefined ? `CR ${row.cr}` : '',
        row.level !== undefined ? `level ${row.level}` : '',
        attacks.length ? `attacks: ${attacks.join(', ')}` : '',
        traits.length ? `traits: ${traits.join(', ')}` : '',
    ].filter(Boolean);

    return parts.join('; ');
}
