import { describe, expect, it } from 'vitest';

import { type Pack, readPack } from '../../lib/pack';
import { demoPackIssues } from '../validate';

import '@/lib/test/install-systems';
import { validatePack } from '@/scripts/templates/lib/import/validate';

const pack = readPack('demo-5e');

type Edit = (extras: {
    heroes: Record<string, unknown>[];
    world: { notes: Record<string, unknown>[]; markers: { id: string }[] };
    battles: { units: { id: string }[] }[];
}) => void;

const messagesAfter = (edit: Edit): string[] => {
    const extras = structuredClone(pack.extras);

    edit(extras as Parameters<Edit>[0]);

    return demoPackIssues({ ...pack, extras }).map((issue) => issue.message);
};

type Include = NonNullable<Pack['manifest']['include']>[number];

const withInclude = (kinds: Include['kinds']): Pack => ({
    ...pack,
    manifest: {
        ...pack.manifest,
        include: [{ from: 'srd-5.2', kinds }],
    },
});

describe('demo-5e pack', () => {
    it('is valid', () => expect(validatePack(pack)).toEqual([]));

    it('reports a field the schema does not know', () => {
        expect(
            messagesAfter(({ heroes }) => {
                heroes[0].speed = 30;
            })
        ).toEqual([expect.stringContaining('heroes.0')]);
    });

    it('reports a token without an id and a row nobody declares', () => {
        expect(
            messagesAfter(({ world }) => {
                world.notes[0].markerId = 'demo:markers.nowhere';
            })
        ).toEqual(['Unknown demo id “markers.nowhere”.']);

        expect(
            messagesAfter(({ world }) => {
                world.markers = world.markers.filter(
                    ({ id }) => id !== 'demo:markers.zoneNorth'
                );
                world.notes[0].markerId = 'demo:markers.zoneNorth';
            })
        ).toEqual(['"demo:markers.zoneNorth" is referenced but not declared']);
    });

    it('reports a row declared twice', () => {
        expect(
            messagesAfter(({ world }) => {
                world.markers.push(world.markers[0]);
            })
        ).toEqual(['id "demo:markers.village" is declared twice']);
    });

    it('reports names the SRD package does not have or the pack does not include', () => {
        expect(
            messagesAfter(({ heroes, battles }) => {
                heroes[1].race = 'Dwarfs';
                heroes[1].subclass = 'Hunter';
                battles[0].units[0].id = 'srd:units.Aboleth';
            })
        ).toEqual([
            'Brask Stonehelm, shield captain: unknown race "Dwarfs"',
            'Brask Stonehelm, shield captain: unknown subclass "Hunter"',
            'units "Aboleth" is not included from the SRD pack',
        ]);
    });

    it('reports an included slug the SRD package does not have', () => {
        const kinds: Include['kinds'] = pack.manifest.include?.[0].kinds ?? {};

        expect(
            demoPackIssues(
                withInclude({
                    ...kinds,
                    units: [...(kinds.units ?? []), 'nobody'],
                })
            ).map((issue) => issue.message)
        ).toEqual(['include: srd-5.2 has no units "nobody"']);
    });
});
