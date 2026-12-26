import type { AbilityKey } from '@/lib/constants/abilities';

export { clamp } from '@/lib/utils/common/clamp';
export {
    numberWord,
    parseDiceExpr,
} from '@/systems/d20/server/compendium/derive/text';

export const ABILITY_BY_SHORT: Record<string, AbilityKey> = {
    str: 'strength',
    dex: 'dexterity',
    con: 'constitution',
    int: 'intelligence',
    wis: 'wisdom',
    cha: 'charisma',
};

export const titleCase = (s: string) =>
    s.replace(
        /(^|[\s-])(\p{L})/gu,
        (_, sep: string, ch: string) => sep + ch.toUpperCase()
    );

export const bySlug = (a: { slug: string }, b: { slug: string }) =>
    a.slug.localeCompare(b.slug);

const GLUED_BULLET = / - (?=[*\p{Lu}])/gu;

/** Open5e runs the paragraph after a list into its last bullet */
const AFTER_LIST =
    / (?=For example, you|Protective Aura\. |Casting this spell on the same spot)/;

/** Open5e glues some lists into one line */
export const splitGluedList = (text: string) =>
    text
        .split('\n')
        .map((line) => {
            const at = line.startsWith('- ')
                ? 0
                : line.search(/: - [*\p{Lu}]/u);

            if (at < 0) return line;

            const intro = at ? `${line.slice(0, at + 1)}\n\n` : '';

            const list = line
                .slice(at ? at + 2 : 0)
                .replace(GLUED_BULLET, '\n- ')
                .replace(AFTER_LIST, '\n\n');

            return intro + list;
        })
        .join('\n');
