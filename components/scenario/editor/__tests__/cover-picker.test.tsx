// @vitest-environment happy-dom
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/scenario', () => ({
    saveScenarioContent: vi.fn(async () => ({ version: 2 })),
    getScenarioPage: vi.fn(),
}));
vi.mock('@/lib/hooks/scenario', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/scenario')>()),
    useMentionSearch: () => async () => [],
    useAutoMentionIndex: () => ({ index: null, refresh: () => {} }),
    useScenarioPage: () => ({ data: undefined }),
}));
vi.mock('@/components/scenario/editor/dialogs/SlidePickerDialog', () => ({
    SlidePickerDialog: ({
        title,
        onPick,
    }: {
        title?: string;
        onPick: (v: { deckId: string; slideId: string }) => void;
    }) => (
        <button type="button" onClick={() => onPick({ deckId: 'd', slideId: 's' })}>
            {title}
        </button>
    ),
}));

import ScenarioEditor from '@/components/scenario/editor';
import { renderWithConfirm } from '@/components/ui/__tests__/uk-intl';
import * as api from '@/lib/api/scenario';
import { useEditorSlots } from '@/lib/hooks/scenario';
import type { ScenarioPage } from '@/types/campaign/scenario';

const page: ScenarioPage = {
    id: 'p1',
    kind: 'scene',
    arc: null,
    title: 'Монастир',
    subtitle: null,
    status: 'draft',
    sortOrder: 0,
    characterId: null,
    version: 1,
    updatedAt: '',
    content: { legend: [], sections: [] },
};

function Harness() {
    const { slots, attach } = useEditorSlots();

    const [client] = useState(() => new QueryClient());

    const { banner } = attach;

    return (
        <QueryClientProvider client={client}>
            <div ref={banner} />
            <ScenarioEditor
                campaignId="c"
                page={page}
                onExit={vi.fn()}
                desk={{ slots }}
            />
        </QueryClientProvider>
    );
}

const sent = () =>
    vi.mocked(api.saveScenarioContent).mock.calls.at(-1)?.[2].content;

const click = (name: string) =>
    act(async () => {
        fireEvent.click(screen.getByRole('button', { name }));
    });

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('cover picker', () => {
    it('writes the picked slide and saves at once; reset removes the field', async () => {
        renderWithConfirm(<Harness />);
        expect(
            screen.queryByRole('button', { name: 'Повернути типовий банер' })
        ).toBeNull();

        await click('Змінити банер');
        await click('Банер сцени');
        expect(sent()?.cover).toEqual({ deckId: 'd', slideId: 's' });

        await click('Повернути типовий банер');
        expect(sent()).not.toHaveProperty('cover');
        expect(api.saveScenarioContent).toHaveBeenCalledTimes(2);
    });
});
