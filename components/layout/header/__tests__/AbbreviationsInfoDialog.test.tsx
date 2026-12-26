// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AbbreviationsInfoDialog } from '@/components/layout/header/AbbreviationsInfoDialog';

afterEach(cleanup);

describe('AbbreviationsInfoDialog', () => {
    it('uses translation keys', () => {
        render(<AbbreviationsInfoDialog />);

        expect(screen.getByText('gameTerms.abbreviations.srOnly')).toBeTruthy();
    });

    it('shows localized abbreviation keys, not hardcoded codes', () => {
        render(<AbbreviationsInfoDialog />);
        fireEvent.click(screen.getByRole('button'));

        expect(
            screen.getByText('gameTerms.abilities.strength.short')
        ).toBeTruthy();
        expect(screen.getByText('gameTerms.statShorts.hitPoints')).toBeTruthy();
        expect(
            screen.getByText('gameTerms.statShorts.armorClass')
        ).toBeTruthy();
        expect(
            screen.getByText('gameTerms.statShorts.spellSaveDC')
        ).toBeTruthy();
        expect(
            screen.queryByText('gameTerms.statShorts.initiative')
        ).toBeNull();
        expect(screen.queryByText('STR')).toBeNull();
    });
});
