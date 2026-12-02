// @vitest-environment happy-dom
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { SlotGrid } from '@/systems/d20/ui/battle/SlotGrid';

enableRealIntl();

describe('SlotGrid', () => {
    it("слоти: п'ять кіл римськими, порожнє коло — без кристалів", () => {
        const b = createMockParticipant();

        render(
            <SlotGrid
                participant={{
                    ...b,
                    spellcasting: {
                        ...b.spellcasting,
                        spellSlots: { '1': { max: 3, current: 2 } },
                    },
                }}
            />
        );

        for (const r of ['I', 'II', 'III', 'IV', 'V'])
            expect(screen.getByText(r)).toBeTruthy();
        expect(screen.getByLabelText('I коло: 2 з 3')).toBeTruthy();
    });
});
