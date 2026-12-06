// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    renderHook,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HeroEyesSelect } from '../HeroEyesSelect';

import { render as renderUk } from '@/components/ui/__tests__/uk-intl';
import { TooltipProvider } from '@/components/ui/tooltip';
import * as api from '@/lib/api/world';
import { useHeroEyes } from '@/lib/hooks/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

vi.mock('@/lib/api/world');

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const render = (ui: React.ReactElement) =>
    renderUk(<TooltipProvider>{ui}</TooltipProvider>);

const heroes = [{ id: 'h1', name: 'Aria', avatar: null }];

describe('HeroEyesSelect', () => {
    it('is an icon button whose popover lists the DM view and heroes', () => {
        const onChange = vi.fn();

        render(
            <HeroEyesSelect heroes={heroes} value={null} onChange={onChange} />
        );

        const trigger = screen.getByRole('button', { name: 'Очима героя' });

        expect(trigger.textContent).toBe('');

        fireEvent.click(trigger);
        fireEvent.click(screen.getByRole('radio', { name: 'Aria' }));

        expect(onChange).toHaveBeenLastCalledWith('h1');
    });

    it('marks the chosen hero and returns to the DM view with null', () => {
        const onChange = vi.fn();

        render(
            <HeroEyesSelect heroes={heroes} value="h1" onChange={onChange} />
        );
        fireEvent.click(screen.getByRole('button', { name: 'Очима героя' }));

        expect(
            screen.getByRole('radio', { name: 'Aria' }).getAttribute('aria-checked')
        ).toBe('true');

        fireEvent.click(screen.getByRole('radio', { name: 'Вигляд ДМ' }));

        expect(onChange).toHaveBeenLastCalledWith(null);
    });
});

describe('useHeroEyes', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={new QueryClient()}>
            {children}
        </QueryClientProvider>
    );

    it('does not fetch the view until a hero is chosen, then sends asHeroId', async () => {
        vi.mocked(api.getWorldView).mockResolvedValue({} as never);

        const { result } = renderHook(() => useHeroEyes('c1', 'm1'), {
            wrapper,
        });

        expect(api.getWorldView).not.toHaveBeenCalled();

        act(() => result.current.setAsHeroId('h1'));

        await waitFor(() =>
            expect(api.getWorldView).toHaveBeenCalledWith('c1', {
                mapId: 'm1',
                asHeroId: 'h1',
            })
        );
    });
});
