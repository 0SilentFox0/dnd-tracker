// @vitest-environment happy-dom
import { useEffect, useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import grimUnits from '@/data/templates/grim-d100/units.json';
import {
    buildUnitFormData,
    buildUnitUpdatePayload,
} from '@/lib/utils/units/unit-form';
import {
    type CharacteristicKey,
    readCharacteristics,
} from '@/systems/wfrp/rules/characteristics/keys';
import { UnitStatsFields } from '@/systems/wfrp/ui/UnitStatsFields';
import type { Unit } from '@/types/content/units';

afterEach(cleanup);

const FATE = 'characters.wfrp.fate';

const creatures = grimUnits.map(
    (row, i) => ({ ...row, id: `u${i}` }) as unknown as Unit
);

/** What the edit form sends after the DM typed `value` into one field */
function sentAfter(unit: Unit, field: string, value: string) {
    const form = { current: buildUnitFormData(unit) };

    function Editor() {
        const [data, setData] = useState(form.current);

        useEffect(() => {
            form.current = data;
        });

        return (
            <UnitStatsFields
                formData={data}
                onChange={(updates) =>
                    setData((prev) => ({ ...prev, ...updates }))
                }
                monsterStats={false}
            />
        );
    }

    render(<Editor />);

    const input = screen.getByRole('textbox', { name: field });

    fireEvent.change(input, { target: { value } });
    fireEvent.blur(input);
    cleanup();

    return buildUnitUpdatePayload(form.current, unit);
}

describe('edit form of a WFRP creature', () => {
    it('Bog Leech Swarm keeps its own characteristics when only Fate changes', () => {
        const leech = creatures.find((u) => u.name === 'Bog Leech Swarm')!;

        const { characteristics } = sentAfter(leech, FATE, '1');

        expect(characteristics).toMatchObject({
            base: {
                ws: 25,
                bs: 5,
                s: 10,
                t: 15,
                i: 30,
                ag: 25,
                dex: 5,
                int: 5,
                wp: 10,
                fel: 5,
            },
            move: 3,
            fate: 1,
        });
    });

    it('every shipped creature keeps what the DM did not touch', () => {
        const base = (key: CharacteristicKey) =>
            `gameTerms.characteristics.${key}.label`;

        for (const unit of creatures) {
            const stored = readCharacteristics(unit);

            expect(
                sentAfter(unit, FATE, '2').characteristics,
                unit.name
            ).toEqual({ ...stored, fate: 2 });
            expect(
                sentAfter(unit, base('ws'), '77').characteristics,
                unit.name
            ).toEqual({ ...stored, base: { ...stored.base, ws: 77 } });
        }
    });
});
