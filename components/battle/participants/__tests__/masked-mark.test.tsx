// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ParticipantRow } from '@/components/battle/participants/ParticipantRow';
import {
    HudSlotContext,
    type HudSlotValue,
} from '@/components/battle/scene/layout/grid/hud-slot-context';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithConfirm } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { HpLabel } from '@/lib/utils/rules/systems/types';

enableRealIntl();

afterEach(cleanup);

const renderRow = (marked: boolean, slot: HudSlotValue | null = null) => {
    const { wrapper: Scene } = fakeScene({
        map: marked ? mazeMap({}, 8, 6) : undefined,
    });

    return renderWithConfirm(
        <Scene>
            <TooltipProvider>
                <HudSlotContext value={slot}>
                <ParticipantRow
                    participant={createMockParticipant()}
                    effects={[]}
                    view={{
                        exact: true,
                        acText: '12',
                        poolText: null,
                        hpLabel: { prefix: null } as HpLabel,
                        current: false,
                        marked,
                    }}
                    impact={null}
                    onSelect={vi.fn()}
                />
                </HudSlotContext>
            </TooltipProvider>
        </Scene>
    );
};

describe('позначка маски у списку учасників', () => {
    it('показує маску для учасника під ілюзією', () => {
        renderRow(true);

        expect(screen.getByLabelText('Підміна')).toBeTruthy();
    });

    it('без ілюзії позначки немає', () => {
        renderRow(false);

        expect(screen.queryByLabelText('Підміна')).toBeNull();
    });
});

describe('participant row in a narrow HUD block', () => {
    it('marks armour class as secondary, so the block can give its room to the name', () => {
        renderRow(false, {
            side: 'left',
            flow: 'col',
            px: { w: 200, h: 120 },
        });

        expect(
            document.querySelector('[data-row-secondary]')?.textContent
        ).toBe('12');
    });
});
