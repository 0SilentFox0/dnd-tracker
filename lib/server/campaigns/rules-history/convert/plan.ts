import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { convertMarks } from '@/lib/utils/rules/magic-layers/convert/convert';
import {
    marksOf,
    sameMarks,
    withMarks,
} from '@/lib/utils/rules/magic-layers/convert/marks';
import type {
    MagicMarks,
    Reserve,
} from '@/lib/utils/rules/magic-layers/convert/types';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';
import type { CharacterResources } from '@/types/characters/state';
import type {
    ConvertedHeroRow,
    MagicConversion,
    ReserveView,
} from '@/types/magic-conversion';

export interface PreparedHero {
    id: string;
    name: string;
    level: number;
    updatedAt: Date;
    from: Reserve;
    to: Reserve;
    /** Spells the prepared copies are named after */
    known: { id: string; level: number; name: string }[];
    /** Copies the game prepares for a hero who had none */
    copies?: Record<string, number>;
    resources: CharacterResources;
    lastConvert: {
        from: string;
        to: string;
        before: MagicMarks;
        after: MagicMarks;
    } | null;
    /** Size of the mana reserve the hero last left: waiting mana marks were counted in it */
    manaSize?: number;
}

interface PaymentSide {
    kind: MagicPayment;
    /** `paymentOf` of the rules: a scale carries its id */
    id: string;
    mana: { name: string; color: string };
}

export interface PreparedConversion {
    /** Raw rules the reserves were built from */
    before: unknown;
    from: PaymentSide;
    to: PaymentSide;
    /** Whether the old rules keep spent reserves between battles */
    kept: boolean;
    /** Whether the new rules do */
    persists: boolean;
    inBattle: boolean;
    heroes: PreparedHero[];
}

export interface ConversionLog extends Record<string, unknown> {
    from: string;
    to: string;
    before: MagicMarks;
    after: MagicMarks;
    view: { before: ReserveView; after: ReserveView };
}

export interface ConversionPlan {
    view: MagicConversion;
    /** `resources` is the object passed in when nothing on the sheet changes */
    writes: { id: string; resources: CharacterResources; log: ConversionLog }[];
}

const viewOf = (
    reserve: Reserve,
    { slotsSpent = {}, charges = {} }: MagicMarks,
    mana: PaymentSide['mana']
): ReserveView => {
    if (reserve.kind === 'none') return { kind: 'none' };

    if (reserve.kind === 'mana')
        return {
            kind: 'mana',
            ...mana,
            max: reserve.max,
            left:
                reserve.max -
                Math.min(charges[MANA_KEY]?.used ?? 0, reserve.max),
        };

    const rows = reserve.units.map(({ key, level, max, apart }) => {
        const used =
            key === null
                ? 0
                : reserve.kind === 'slots'
                  ? (slotsSpent[key] ?? 0)
                  : (charges[key]?.used ?? 0);

        return {
            key: key ?? '',
            level,
            max,
            left: max - Math.min(used, max),
            ...(apart && { apart }),
        };
    });

    if (reserve.kind === 'charges')
        return {
            kind: 'charges',
            left: rows.reduce((n, r) => n + r.left, 0),
            max: rows.reduce((n, r) => n + r.max, 0),
        };

    if (reserve.kind === 'slots')
        return {
            kind: 'slots',
            rows: rows.sort((a, b) => a.level - b.level),
        };

    const levels = [...new Set(rows.map((r) => r.level))].sort((a, b) => a - b);

    return {
        kind: 'copies',
        rows: levels.map((level) => {
            const own = rows.filter((r) => r.level === level);

            return {
                key: String(level),
                level,
                left: own.reduce((n, r) => n + r.left, 0),
                max: own.reduce((n, r) => n + r.max, 0),
            };
        }),
    };
};

const preparedList = ({
    copies,
    known,
}: PreparedHero): ConvertedHeroRow['prepared'] =>
    copies &&
    Object.entries(copies)
        .map(([ref, count]) => {
            const [level, ...id] = ref.split(':');

            const spell = known.find((s) => s.id === id.join(':'));

            return { spell: spell?.name ?? '', level: Number(level), count };
        })
        .sort((a, b) => a.level - b.level);

/** Old mana marks coming back into a pool of another size keep their share, not their number */
function resizedMana(
    { from, to, manaSize }: PreparedHero,
    old: MagicMarks,
    exact: boolean
): MagicMarks | null {
    if (to.kind !== 'mana' || !(exact || from.kind === 'none')) return null;

    if (!manaSize || manaSize === to.max || !old.charges?.[MANA_KEY])
        return null;

    return convertMarks({ ...to, max: manaSize }, to, old);
}

function planHero(
    prepared: PreparedConversion,
    hero: PreparedHero,
    current: CharacterResources
) {
    const { from, to, kept, persists } = prepared;

    const sheet = marksOf(current);

    const spent = kept ? sheet : {};

    const last = hero.lastConvert;

    const exact =
        persists &&
        hero.to.kind !== 'none' &&
        !!last &&
        last.to === from.id &&
        last.from === to.id &&
        sameMarks(last.after, sheet);

    const resized = persists
        ? resizedMana(hero, exact ? last.before : spent, exact)
        : null;

    // nothing to write into: the marks wait on the sheet
    const marks =
        !persists || hero.to.kind === 'none'
            ? sheet
            : (resized ??
              (exact ? last.before : convertMarks(hero.from, hero.to, spent)));

    const changed = !sameMarks(sheet, marks) || !!hero.copies;

    const view = {
        before: viewOf(hero.from, spent, from.mana),
        after: viewOf(hero.to, persists ? marks : {}, to.mana),
    };

    return {
        sheet,
        marks,
        exact: exact && !resized,
        view,
        resources: changed
            ? {
                  ...withMarks(current, marks),
                  ...(hero.copies && { copies: hero.copies }),
              }
            : current,
    };
}

/** Pure: resources come from `prepared`, or from the rows locked by the writer */
export function planConversion(
    prepared: PreparedConversion,
    resources?: ReadonlyMap<string, CharacterResources>
): ConversionPlan {
    const rows: ConvertedHeroRow[] = [];

    const writes: ConversionPlan['writes'] = [];

    const hashed: unknown[] = [];

    let idle = 0;

    for (const hero of prepared.heroes) {
        const current = resources?.get(hero.id) ?? hero.resources;

        const plan = planHero(prepared, hero, current);

        hashed.push({
            id: hero.id,
            marksBefore: plan.sheet,
            marksAfter: plan.marks,
            copies: hero.copies ?? null,
        });

        if (hero.from.kind === 'none' && hero.to.kind === 'none') {
            idle += 1;
            continue;
        }

        rows.push({
            characterId: hero.id,
            name: hero.name,
            level: hero.level,
            ...plan.view,
            exact: plan.exact,
            ...(hero.copies && { prepared: preparedList(hero) }),
        });

        writes.push({
            id: hero.id,
            resources: plan.resources,
            log: {
                from: prepared.from.id,
                to: prepared.to.id,
                before: plan.sheet,
                after: plan.marks,
                view: plan.view,
            },
        });
    }

    return {
        view: {
            from: prepared.from.kind,
            to: prepared.to.kind,
            persists: prepared.persists,
            heroes: rows,
            idle,
            inBattle: prepared.inBattle,
            expected: hashJson({
                before: prepared.before,
                payment: prepared.to.id,
                heroes: hashed.sort((a, b) =>
                    (a as { id: string }).id.localeCompare(
                        (b as { id: string }).id
                    )
                ),
            }),
        },
        writes,
    };
}
