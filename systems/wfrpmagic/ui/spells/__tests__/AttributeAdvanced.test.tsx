// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    listOptions,
    pickOption,
} from '@/components/ui/__tests__/radix-select';
import type { AttributeEntry } from '@/lib/utils/spells/model/schema';
import { AttributeAdvanced } from '@/systems/wfrpmagic/ui/spells/AttributeAdvanced';

const conditions = ['stunned', 'bleeding'].map((key) => ({
    key,
    maxLevel: null,
    endTest: null,
    timed: true,
    label: key,
}));

function Harness({ initial }: { initial?: Partial<AttributeEntry> }) {
    const [value, setValue] = useState<AttributeEntry>({
        condition: 'stunned',
        ...initial,
    });

    return (
        <>
            <AttributeAdvanced
                entry={value}
                index={2}
                patch={(change) => setValue((prev) => ({ ...prev, ...change }))}
                conditions={conditions}
                te={(key) => key}
            />
            <output data-testid="json">{JSON.stringify(value)}</output>
        </>
    );
}

const entry = () =>
    JSON.parse(screen.getByTestId('json').textContent ?? '{}') as AttributeEntry;

const open = (initial?: Partial<AttributeEntry>) => {
    render(<Harness initial={initial} />);
    fireEvent.click(screen.getByText('attributeAdvanced'));
};

const TOUGHNESS = 'gameTerms.characteristics.t.label';

const pick = (label: string, option: string) =>
    pickOption(screen.getByLabelText(label), option);

describe('AttributeAdvanced', () => {
    afterEach(cleanup);

    it('shows the fields in one order, the details of a test only with the test', async () => {
        open();

        const ids = () =>
            [...document.querySelectorAll('[id^="magic-attribute-"]')].map(
                (el) => el.id
            );

        const plain = ids();

        expect(plain).toEqual(
            [
                'lock',
                'break',
                'end-test',
                'strength',
                'round-test',
                'resist',
                'then',
                'swap',
            ].map((name) => `magic-attribute-${name}-2`)
        );

        await pick('attributeRoundTest', TOUGHNESS);
        await pick('attributeResist', TOUGHNESS);

        expect(ids().filter((id) => !plain.includes(id))).toEqual(
            ['round-at', 'round-difficulty', 'round-fail', 'resist-wounded'].map(
                (name) => `magic-attribute-${name}-2`
            )
        );
    });

    it('a round test starts with a lost turn and keeps its details', async () => {
        open();

        await pick('attributeRoundTest', TOUGHNESS);
        expect(entry().roundTest).toEqual({
            test: 't',
            at: 'roundStart',
            onFail: 'loseTurn',
        });

        await pick('attributeRoundAt', 'attributeAt_roundEnd');
        await pick('resistDifficulty', 'gameTerms.difficulty.hard');
        await pick('attributeOnFail', 'condition.bleeding');
        expect(entry().roundTest).toEqual({
            test: 't',
            at: 'roundEnd',
            difficulty: 'hard',
            onFail: { condition: 'bleeding' },
        });
        expect(screen.getByLabelText('attributeOnFail')).toHaveTextContent(
            'condition.bleeding'
        );

        await pick('attributeOnFail', 'attributeLoseTurn');
        expect(entry().roundTest?.onFail).toBe('loseTurn');

        await pick('attributeRoundTest', 'attributeNone');
        expect(entry().roundTest).toBeUndefined();
    });

    it('a resist keeps its difficulty and may ask only the wounded', async () => {
        open({ resist: { test: 'wp', difficulty: 'easy' } });

        await pick('attributeResist', TOUGHNESS);
        fireEvent.click(screen.getByLabelText('attributeResistWounded'));
        expect(entry().resist).toEqual({
            test: 't',
            difficulty: 'easy',
            when: 'wounded',
        });

        fireEvent.click(screen.getByLabelText('attributeResistWounded'));
        expect(entry().resist).toEqual({ test: 't', difficulty: 'easy' });

        await pick('attributeResist', 'attributeNone');
        expect(entry().resist).toBeUndefined();
    });

    it('writes the end test, the follow-up and the swap, and clears them', async () => {
        open({ then: { condition: 'stunned', levels: 2 } });

        expect(
            (await listOptions(screen.getByLabelText('attributeSwap'))).map(
                (o) => o.textContent
            )
        ).toEqual([
            'attributeNone',
            'condition.stunned',
            'condition.bleeding',
            'condition.unconscious',
        ]);
        fireEvent.click(
            screen.getByRole('option', { name: 'condition.unconscious' })
        );
        await pick('attributeEndTest', TOUGHNESS);
        await pick('attributeThen', 'condition.bleeding');
        expect(entry()).toEqual({
            condition: 'stunned',
            endTest: 't',
            then: { condition: 'bleeding', levels: 2 },
            ifState: { condition: 'stunned', swap: 'unconscious' },
        });

        for (const label of ['attributeSwap', 'attributeEndTest', 'attributeThen'])
            await pick(label, 'attributeNone');

        expect(entry()).toEqual({ condition: 'stunned' });
    });

    it('strength is a number, or the text of a formula', () => {
        open();

        const input = screen.getByLabelText('attributeStrength');

        fireEvent.change(input, { target: { value: '40' } });
        fireEvent.blur(input);
        expect(entry().strength).toBe(40);

        fireEvent.change(input, { target: { value: '0' } });
        fireEvent.blur(input);
        expect(entry().strength).toBeUndefined();

        cleanup();
        open({ strength: { formula: 'wp_bonus * 10' } });
        expect(screen.getByText('wp_bonus * 10').id).toBe(
            'magic-attribute-strength-2'
        );
    });
});
