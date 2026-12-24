// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ParticipantRow } from '@/components/battle/participants/ParticipantRow';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithConfirm } from '@/lib/i18n/test/render-uk';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { HpLabel } from '@/lib/utils/rules/systems/types';

enableRealIntl();

afterEach(cleanup);

const renderRow = (marked: boolean) => {
    const { wrapper: Scene } = fakeScene({
        map: marked ? mazeMap({}, 8, 6) : undefined,
    });

    return renderWithConfirm(
        <Scene>
            <TooltipProvider>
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
