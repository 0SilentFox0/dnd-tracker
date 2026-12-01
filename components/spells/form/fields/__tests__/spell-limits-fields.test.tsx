// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SpellLimitsFields } from '@/components/spells/form/fields/SpellLimitsFields';
import type { SpellCastingTime } from '@/lib/utils/spells/model/schema';

let latest: SpellCastingTime | undefined;

function Harness({ initial }: { initial?: SpellCastingTime }) {
    const [casting, setCasting] = useState(initial);

    return (
        <SpellLimitsFields
            casting={casting}
            onChange={(next) => {
                latest = next;
                setCasting(next);
            }}
        />
    );
}

const input = (name: string) =>
    document.getElementById(`spell-limit-${name}`) as HTMLInputElement;

afterEach(() => {
    cleanup();
    latest = undefined;
});

describe('SpellLimitsFields', () => {
    it('typing perTurn keeps the other casting fields', () => {
        render(<Harness initial={{ rounds: 3 }} />);

        fireEvent.change(input('perTurn'), { target: { value: '1' } });

        expect(latest).toEqual({ rounds: 3, limits: { perTurn: 1 } });
    });

    it('clearing every field drops limits from casting', () => {
        render(<Harness initial={{ limits: { perTurn: 1 } }} />);

        fireEvent.change(input('perTurn'), { target: { value: '' } });

        expect(latest).toBeUndefined();
    });

    it('recharge hides perBattle', () => {
        render(<Harness initial={{ limits: { perBattle: 2, recharge: 5 } }} />);

        expect(input('perBattle')).toBeNull();
        expect(input('perTurn')).not.toBeNull();
        expect(screen.getByTestId('spell-limits')).toBeTruthy();
    });
});
