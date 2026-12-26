// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useRulesSection } from '../useRulesSection';

import '@/components/systems/registry';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const nav = vi.hoisted(() => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    search: '',
    mobile: false,
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: nav.push, replace: nav.replace, back: nav.back }),
    usePathname: () => '/rules',
    useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock('@/lib/hooks/common/device/useIsMobile', () => ({
    DESKTOP_QUERY: '(min-width: 1024px)',
    useIsCompact: () => nav.mobile,
    useIsMobile: () => nav.mobile,
}));
vi.mock('@/lib/hooks/campaigns/rules/useRemoveCustomCondition', () => ({
    useRemoveCustomCondition: () => ({
        remove: vi.fn(),
        isPending: false,
        usage: null,
        closeUsage: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignModules', () => ({
    useCampaignModules: () => ({
        toggles: [],
        toggle: vi.fn(),
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: DEFAULT_RULES, isLoading: false }),
    useUpdateCampaignRules: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
}));

beforeEach(() => mockMatchMedia(false));

afterEach(() => {
    cleanup();
    Object.assign(nav, { search: '', mobile: false });
    vi.clearAllMocks();
});

describe('useRulesSection', () => {
    const keys = ['system', 'initiative'];

    it('reads a known section from the URL', () => {
        nav.search = 'section=initiative';

        const { result } = renderHook(() => useRulesSection(keys));

        expect(result.current.section).toBe('initiative');
    });

    it('ignores an unknown key', () => {
        nav.search = 'section=nope';

        const { result } = renderHook(() => useRulesSection(keys));

        expect(result.current.section).toBeNull();
    });

    it('replaces on desktop and pushes on phone', () => {
        const { result } = renderHook(() => useRulesSection(keys));

        act(() => result.current.setSection('initiative'));
        expect(nav.replace).toHaveBeenCalledWith('/rules?section=initiative', {
            scroll: false,
        });

        nav.mobile = true;

        const phone = renderHook(() => useRulesSection(keys));

        act(() => phone.result.current.setSection('system'));
        expect(nav.push).toHaveBeenCalledWith('/rules?section=system', {
            scroll: false,
        });

        act(() => phone.result.current.setSection(null));
        expect(nav.back).toHaveBeenCalled();
    });
});
