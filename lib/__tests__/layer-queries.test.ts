import { describe, expect, it } from 'vitest';

import { layerViolations } from './helpers/layer-queries';
import { readSource, sources } from './helpers/source-files';

/** Their campaigns own all their rows: a demo or a check created from a bundle, a finished backfill over several campaigns. */
const STORED_ROWS_ONLY = new Set([
    'systems/d20/server/hero/demo.ts',
    'scripts/constructor/source-sync-check.ts',
    'scripts/templates/systems/wfrp/archive/backfill-spell-missile.ts',
]);

const violations = (code: string) =>
    layerViolations('a.ts', code).map((v) => v.replace(/^a\.ts:\d+ /, ''));

describe('queries over content models', () => {
    it('hold for the rows of a template base as well', () => {
        const files = ['app', 'lib', 'systems', 'scripts']
            .flatMap(sources)
            .filter((f) => !STORED_ROWS_ONLY.has(f));

        expect(files.flatMap((f) => layerViolations(f, readSource(f)))).toEqual(
            []
        );
    });
});

describe('layerViolations', () => {
    it.each([
        [
            'a relation filter, however deep',
            `db.campaign.findUnique({ where: { id }, select: { ...(on && { spells: { where: { OR: [{ groupId }, { spellGroup: { mainSkills: { some: { id } } } }] } } }) } })`,
            ['filter Spell.spellGroup'],
        ],
        [
            'a filter kept in a variable',
            `const where = { campaignId, race: { name } }; db.unit.findMany({ where })`,
            ['filter Unit.race'],
        ],
        [
            'an order by a relation',
            `db.spell.findMany({ where: { campaignId }, orderBy: [{ spellGroup: { name: 'asc' } }] })`,
            ['order Spell.spellGroup'],
        ],
        [
            'content counted, filtered or joined from another model',
            `db.campaign.findMany({ where: { units: { some: {} } }, select: { _count: { select: { units: true, members: true } } } });
             db.character.findFirst({ include: { selectedBackground: true } })`,
            [
                'filter Campaign.units',
                'count Campaign.units',
                'relation Character.selectedBackground',
            ],
        ],
        [
            'a read that does not name the campaign',
            `db.artifact.findMany({ where: { setId } })`,
            ['no campaign Artifact.findMany'],
        ],
    ])('reports %s', (_, code, expected) => {
        expect(violations(code)).toEqual(expected);
    });

    it('accepts columns, layered relations and filters it cannot see', () => {
        expect(
            violations(`
                db.spell.findMany({ where: { campaignId, NOT: { groupId } }, include: { spellGroup: true }, orderBy: { name: 'asc' } });
                db.campaign.findUnique({ where: { id }, include: { spells: { where: { level: 1 } } } });
                db.unit.findMany({ where });
                db.unit.update({ where: { id }, data });
            `)
        ).toEqual([]);
    });
});
