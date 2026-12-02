// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({ hudFontClassName: '' }));

import '@/components/systems/registry';
import '@/lib/test/install-systems';
import { ParticipantDetails } from '@/components/battle/participants/ParticipantDetails';
import { DockHp } from '@/components/battle/turn/dock/DockHp';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

describe('hpLabel: підпис HP за системою', () => {
    afterEach(cleanup);

    it('DockHp: d20 — лише фігура, wfrp — «Рани» перед фігурою', () => {
        for (const [system, text] of [
            [undefined, '20 / 20'],
            ['wfrp', 'Рани 20 / 20'],
        ] as const) {
            const { wrapper } = fakeScene({ system });

            const { container } = render(<DockHp />, { wrapper });

            expect(
                container.querySelector('[data-slot="dock-hp"]')?.textContent
            ).toBe(text);
            cleanup();
        }
    });

    it('ParticipantDetails: той самий підпис, що й у dock', () => {
        for (const [system, wounds] of [
            [undefined, false],
            ['wfrp', true],
        ] as const) {
            const { wrapper, me } = fakeScene({ system });

            render(
                <TooltipProvider>
                    <ParticipantDetails participant={me} />
                </TooltipProvider>,
                { wrapper }
            );
            expect(!!screen.queryByText('Рани 20 / 20')).toBe(wounds);
            expect(!!screen.queryByText('20 / 20')).toBe(!wounds);
            cleanup();
        }
    });
});
