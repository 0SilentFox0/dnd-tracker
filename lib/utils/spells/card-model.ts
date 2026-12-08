import {
    spellDescriptionBody,
    spellHeaderFacts,
} from '@/lib/utils/spells/description-body';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { Spell } from '@/types/spells';

export interface SpellCardModel {
    id: string;
    name: string;
    icon: string | null;
    level: number;
    schoolKey: string | null;
    school: string | null;
    lead: string | null;
    timeLabelKey: string | null;
    range: string | null;
    duration: string | null;
    damage: string | null;
    components: string | null;
    material: string | null;
    concentration: boolean;
    ritual: boolean;
    classes: string[];
    meta: { targetKind: string; dice: number; save: string | null };
}

const SENTENCE_END = /(?<=[.!?])\s/;

const MARKUP = /[#*_`>[\]]/g;

function leadOf(description: string | null): string | null {
    if (!description) return null;

    const plain = spellDescriptionBody(description).replace(MARKUP, '').trim();

    return plain.split(SENTENCE_END)[0]?.trim() || null;
}

const CONCENTRATION = /^(?:concentration|концентрація)\s*,?\s*(?:up\s+to|до)\s+(.+)$/i;

export function splitDuration(raw: string | null): {
    duration: string | null;
    concentration: boolean;
} {
    const text = raw?.trim();

    if (!text) return { duration: null, concentration: false };

    const match = CONCENTRATION.exec(text);

    return match
        ? { duration: match[1].trim(), concentration: true }
        : { duration: text, concentration: false };
}

const MATERIAL = /^([^(]*?)\s*\(([^]*)\)\s*$/;

export function splitComponents(raw: string | null): {
    components: string | null;
    material: string | null;
} {
    const text = raw?.trim();

    if (!text) return { components: null, material: null };

    const match = MATERIAL.exec(text);

    if (!match) return { components: text, material: null };

    return { components: match[1].trim() || null, material: match[2].trim() || null };
}

function componentsOf(spell: Spell): string | null {
    const flags = spell.componentFlags;

    if (!flags) return spell.components?.trim() || null;

    const letters = (['v', 's', 'm'] as const)
        .filter((key) => flags[key])
        .map((key) => key.toUpperCase());

    return letters.length ? letters.join(' ') : null;
}

export function spellCardModel(spell: Spell): SpellCardModel {
    const def = readSpellDefinition({
        id: spell.id,
        dice: spell.dice,
        cost: spell.cost,
        casting: spell.casting,
        targeting: spell.targeting,
        resolution: spell.resolution,
        spellEffects: spell.spellEffects,
        raceModifiers: spell.raceModifiers,
        dieSides: spell.dieSides,
        damageBonus: spell.damageBonus,
        concentration: spell.concentration,
        ritual: spell.ritual,
    });

    const range =
        def.targeting.kind === 'self'
            ? 'self'
            : 'range' in def.targeting && typeof def.targeting.range === 'number'
              ? String(def.targeting.range)
              : null;

    const bonus = def.damageBonus ? `${def.damageBonus > 0 ? '+' : ''}${def.damageBonus}` : '';

    const header = spell.description
        ? spellHeaderFacts(spell.description)
        : null;

    const { duration, concentration } = splitDuration(header?.duration || null);

    const { components, material } = splitComponents(header?.components || componentsOf(spell));

    return {
        id: spell.id,
        name: spell.name,
        icon: spell.icon,
        level: spell.level,
        schoolKey: spell.spellGroup?.name ?? null,
        school: header?.school || null,
        lead: leadOf(spell.description),
        timeLabelKey: header?.time || (def.casting?.text ?? def.cost),
        range: header?.range || range,
        duration,
        damage: def.dice > 0 ? `${def.dice}d${def.dieSides ?? 6}${bonus}` : null,
        components,
        material,
        concentration: def.concentration === true || concentration,
        ritual: def.ritual === true,
        meta: {
            targetKind: def.targeting.kind,
            dice: def.dice,
            save: def.resolution.kind === 'save' ? def.resolution.ability : null,
        },
        classes: spell.lists?.length ? spell.lists : (header?.classes ?? []),
    };
}
