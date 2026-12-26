import { isRecord } from '@/lib/utils/common/records/is-record';

export type AdvanceMod = {
    skill: string;
    inCareer?: true;
    flatCost?: number;
    exceptSpec?: string[];
};

export type PurchaseMods = {
    advance: AdvanceMod[];
    magicResistance: boolean;
    spellTalent: boolean;
};

export type TalentFlags = { magicResistance: boolean; spellTalent: boolean };

export type FeatAbilities = ReadonlyMap<string, { abilities?: unknown }>;

export const NO_MODS: PurchaseMods = {
    advance: [],
    magicResistance: false,
    spellTalent: false,
};

const SPELL_KINDS = ['wfrpSpellList', 'wfrpSpellPick'];

function effectsOf(abilities: unknown): Record<string, unknown>[] {
    if (!Array.isArray(abilities)) return [];

    return abilities.flatMap((a) =>
        isRecord(a) && Array.isArray(a.effects)
            ? a.effects.filter(isRecord)
            : []
    );
}

const flagsOfEffects = (effects: Record<string, unknown>[]): TalentFlags => ({
    magicResistance: effects.some(
        (e) => e.kind === 'wfrpTalent' && e.talent === 'magicResistance'
    ),
    spellTalent: effects.some((e) => SPELL_KINDS.includes(String(e.kind))),
});

export const talentFlagsOf = (abilities: unknown): TalentFlags =>
    flagsOfEffects(effectsOf(abilities));

function advanceModsOf(effects: Record<string, unknown>[]): AdvanceMod[] {
    return effects.flatMap((e) =>
        e.kind === 'wfrpAdvanceMod' && typeof e.skill === 'string'
            ? [
                  {
                      skill: e.skill,
                      ...(e.inCareer === true
                          ? { inCareer: true as const }
                          : {}),
                      ...(typeof e.flatCost === 'number'
                          ? { flatCost: e.flatCost }
                          : {}),
                      ...(Array.isArray(e.exceptSpec)
                          ? { exceptSpec: e.exceptSpec.map(String) }
                          : {}),
                  },
              ]
            : []
    );
}

/** What the bought talents change in advancement: prices and the magic exclusion */
export function purchaseModsOf(
    talents: Record<string, number>,
    feats: FeatAbilities,
    skillAdvances: Record<string, number> = {}
): PurchaseMods {
    const out: PurchaseMods = {
        advance: [],
        magicResistance: false,
        spellTalent: Object.entries(skillAdvances).some(
            ([key, n]) => n > 0 && key.split(':')[0] === 'channelling'
        ),
    };

    for (const [id, rank] of Object.entries(talents)) {
        if (!rank) continue;

        const effects = effectsOf(feats.get(id)?.abilities);

        const flags = flagsOfEffects(effects);

        out.advance.push(...advanceModsOf(effects));
        out.magicResistance ||= flags.magicResistance;
        out.spellTalent ||= flags.spellTalent;
    }

    return out;
}

/** A mod key matches a skill exactly or by its group prefix (`art` ~ `art:painting`) */
export function advanceModFor(
    mods: PurchaseMods | undefined,
    kind: 'characteristic' | 'skill' | 'talent',
    key: string
): AdvanceMod | undefined {
    if (kind !== 'skill' || !mods) return undefined;

    const [group, spec] = key.split(':');

    const hits = mods.advance.filter(
        (m) =>
            m.skill === key ||
            (m.skill === group &&
                !(spec !== undefined && m.exceptSpec?.includes(spec)))
    );

    return hits.find((m) => m.flatCost !== undefined) ?? hits[0];
}

/** `EXCLUDED` when the purchase breaks the Magic Resistance / spellcasting split */
export function purchaseExcluded(
    mods: PurchaseMods | undefined,
    kind: 'characteristic' | 'skill' | 'talent',
    key: string,
    flags: TalentFlags | undefined
): boolean {
    if (!mods) return false;

    if (kind === 'skill')
        return mods.magicResistance && key.split(':')[0] === 'channelling';

    if (kind !== 'talent' || !flags) return false;

    return (
        (mods.magicResistance && flags.spellTalent) ||
        (mods.spellTalent && flags.magicResistance)
    );
}
