// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/spells', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/spells')>()),
    useSpellGroups: () => ({ data: [] }),
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        id,
        value,
        options,
        onValueChange,
    }: {
        id?: string;
        value: string;
        options: { value: string; label: string }[];
        onValueChange: (v: string) => void;
    }) => (
        <select
            id={id}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

import { ZoneExtrasEditor } from '../ZoneExtrasEditor';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import {
    type SpellZone,
    SpellZoneSchema,
} from '@/lib/utils/spells/model/schema';

function Harness({ onValue }: { onValue: (z: SpellZone) => void }) {
    const [zone, setZone] = useState<SpellZone>({ rounds: 3 });

    return (
        <AbilityEditorProvider value={{ campaignId: 'c1', errorsByPath: {} }}>
            <ZoneExtrasEditor
                zone={zone}
                path="zone"
                onChange={(z) => {
                    setZone(z);
                    onValue(z);
                }}
            />
        </AbilityEditorProvider>
    );
}

const z = (k: string) => `editors.spellEffects.zone.${k}`;

describe('ZoneExtrasEditor', () => {
    afterEach(cleanup);

    it('move, then barrier replaces it; trap flags and round triggers stay valid', () => {
        const onValue = vi.fn();

        render(<Harness onValue={onValue} />);

        const last = () => onValue.mock.calls.at(-1)![0] as SpellZone;

        fireEvent.click(screen.getByLabelText(z('move')));
        expect(last().move).toMatchObject({ feet: 30, by: 'action' });

        fireEvent.change(screen.getByLabelText(z('moveBy')), {
            target: { value: 'drift' },
        });
        expect(last().move?.by).toBe('drift');

        fireEvent.click(screen.getByLabelText(z('barrier')));
        expect(last().move).toBeUndefined();
        expect(last().barrier).toMatchObject({
            blocks: 'enter',
            who: 'enemies',
        });

        fireEvent.click(screen.getByLabelText(z('hidden')));
        fireEvent.click(screen.getByLabelText(z('consumeOnFire')));
        fireEvent.click(screen.getByLabelText(z('expires')));
        fireEvent.click(screen.getByText(z('addOnRound')));

        expect(last()).toMatchObject({
            hidden: true,
            consumeOnFire: true,
            onRound: [{ round: 1, effects: [] }],
        });
        expect(last().rounds).toBeUndefined();
        expect(SpellZoneSchema.safeParse(last()).success).toBe(true);
    });

    it('clearing the barrier tags leaves the field empty for the next word', () => {
        const onValue = vi.fn();

        render(<Harness onValue={onValue} />);

        fireEvent.click(screen.getByLabelText(z('barrier')));
        fireEvent.change(screen.getByLabelText(z('barrierWho')), {
            target: { value: 'tags' },
        });

        const tags = () =>
            screen.getByLabelText(z('barrierTags')) as HTMLInputElement;

        fireEvent.change(tags(), { target: { value: 'fey' } });
        fireEvent.change(tags(), { target: { value: '' } });
        expect(tags().value).toBe('');

        fireEvent.change(tags(), { target: { value: 'fiend' } });
        expect(onValue.mock.calls.at(-1)![0].barrier.who).toEqual({
            tags: ['fiend'],
        });
    });
});
