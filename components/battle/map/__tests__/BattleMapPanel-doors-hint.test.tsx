// @vitest-environment happy-dom

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattleMapPanel } from '../panels/BattleMapPanel';

import '@/lib/test/install-systems';
import { NoticeStackContext } from '@/components/battle/scene/layout/MapStrip';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

vi.mock('@/components/battle/use-system-battle-ui', () => ({
    useSystemFx: () => undefined,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: ({ id }: { id: string }) => <div data-testid="hint">{id}</div>,
}));

enableRealIntl();

afterEach(cleanup);

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

function panel(phone: boolean) {
    const stack = document.createElement('div');

    document.body.append(stack);

    const scene = fakeScene({
        map: {
            cols: 10,
            rows: 5,
            background: null,
            opacity: 0.3,
            doors: { '1:1:e': { open: false } },
        },
    });

    const Wrapper = scene.wrapper;

    const view = render(
        <NoticeStackContext value={stack}>
            <Wrapper>
                <TooltipProvider>
                    <BattleMapPanel phone={phone} />
                </TooltipProvider>
            </Wrapper>
        </NoticeStackContext>
    );

    return { stack, ...view };
}

describe('doors hint placement', () => {
    it('desktop renders it in the notice stack, clear of the bottom HUD blocks', () => {
        const { stack, container } = panel(false);

        expect(stack.contains(screen.getByTestId('hint'))).toBe(true);
        expect(container.contains(screen.getByTestId('hint'))).toBe(false);
    });

    it('phone keeps it in the panel flow', () => {
        const { stack, container } = panel(true);

        expect(container.contains(screen.getByTestId('hint'))).toBe(true);
        expect(stack.contains(screen.getByTestId('hint'))).toBe(false);
    });
});
