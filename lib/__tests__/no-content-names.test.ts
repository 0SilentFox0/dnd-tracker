import { describe, expect, it } from 'vitest';

import {
    contentNames,
    quotedNames,
    scanContentNames,
} from './helpers/content-names';

const DIRS = ['lib', 'components', 'app', 'systems', 'types'];

/** A file, or a folder when it ends with `/` */
const ALLOWED_FILES: Record<string, string> = {
    'components/fx/labels.ts':
        'UI labels of built-in FX archetypes/elements/auras, keyed by FX kind (names coincide with library content)',
    'components/battle/dev/': 'dev-only playground',
    'lib/hooks/battle/dev/': 'dev-only mock participants for the FX/map playground',
    'lib/constants/import-aliases/':
        'CSV import header aliases and example cells (user-facing sample data, not engine rules)',
    'lib/server/demo/seed/':
        'debt: the demo campaign picks library rows by name until it becomes a template (S7-11)',
    'lib/utils/characters/generate/':
        'archetypes and person names of the random hero generator',
};

const ALLOWED: Record<string, string> = {
    'lib/constants/spell-groups.ts: Divination':
        'school of magic, also the name of a spell',
    'lib/utils/battle/fx/preview-units.ts: Warrior':
        'stand-in fighter of the spell preview',
    'lib/utils/battle/fx/preview-units.ts: Ogre':
        'stand-in fighter of the spell preview',
    'lib/utils/battle/fx/preview-units.ts: Lich':
        'stand-in fighter of the spell preview',
    'lib/utils/rules/defaults.ts: Unarmed Strike':
        'default attack of a hero without a weapon',
    'lib/utils/units/monster-core-traits.ts: Regeneration':
        'heading of a stat block trait, also the name of a spell',
    'systems/wfrp/rules/combat/extract-attacks.ts: Unarmed Strike':
        'default attack of a hero without a weapon',
    'systems/wfrp/rules/creation/trappings.ts: Writing Kit':
        'debt: starting trappings are listed in code',
    'systems/wfrp/rules/creation/trappings.ts: Ear Pick':
        'debt: starting trappings are listed in code',
};

const fileRuleOf = (hit: string): string | undefined => {
    const file = hit.slice(0, hit.indexOf(': '));

    return Object.keys(ALLOWED_FILES).find((rule) =>
        rule.endsWith('/') ? file.startsWith(rule) : file === rule
    );
};

describe('engine has no content names', () => {
    const hits = scanContentNames(DIRS);

    it('no name from a template package appears as a string literal', () =>
        expect(
            hits.filter((hit) => !fileRuleOf(hit) && !(hit in ALLOWED))
        ).toEqual([]));

    it('every exception is still needed (drop the entry)', () => {
        const usedRules = new Set(hits.map(fileRuleOf));

        expect([
            ...Object.keys(ALLOWED_FILES).filter((r) => !usedRules.has(r)),
            ...Object.keys(ALLOWED).filter((entry) => !hits.includes(entry)),
        ]).toEqual([]);
    });

    it('takes the names of every package, English and translated', () => {
        const names = contentNames();

        for (const name of [
            'Dark Elves',
            'Темні ельфи',
            'Aboleth',
            'Аболет',
            'Spark Flick',
            'Archivist',
        ])
            expect(names, name).toContain(name);
    });

    it('skips one-word English names of kinds that are ordinary words', () => {
        const names = contentNames();

        for (const word of ['Success', 'Alert', 'Attack', 'Comb'])
            expect(names, word).not.toContain(word);
    });

    it('finds a literal in any quotes, also after an apostrophe, but not in a comment', () => {
        const names = new Set(['Fireball', "Archer's Dream"]);

        for (const source of [
            "const a = 'Fireball';",
            'const a = "Fireball";',
            'const a = `Fireball`;',
            "const a = <p>don't</p>; const b = 'Fireball';",
            "const a = 'image/*'; const b = 'Fireball'; /* c */",
        ])
            expect(quotedNames(source, names), source).toEqual(['Fireball']);

        expect(quotedNames('const a = "Archer\'s Dream";', names)).toEqual([
            "Archer's Dream",
        ]);
        expect(quotedNames("// 'Fireball'\nconst a = 1;", names)).toEqual([]);
        expect(quotedNames("const a = 'Fireball!';", names)).toEqual([]);
    });
});
