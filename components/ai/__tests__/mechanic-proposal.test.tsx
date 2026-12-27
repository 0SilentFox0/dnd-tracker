// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AssistantPage from '@/app/(app)/campaigns/[id]/dm/assistant/page';
import { AssistantIntentCard } from '@/components/ai/assistant/AssistantIntentCard';
import { AiComposer } from '@/components/ai/chat/AiComposer';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { IntentDetail, MechanicDraftView } from '@/types/assistant';

vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignDM: async () => ({ campaign: { name: 'C' } }),
}));

enableRealIntl();

afterEach(cleanup);

const view: MechanicDraftView = {
    sections: [
        {
            title: 'Fatigue',
            lines: ['When a battle starts', 'x'.repeat(200)],
            note: 'Heroes',
        },
        { title: 'Fatigue scale', lines: ['From 0 to 5'] },
    ],
    odds: ['Fires: 100%'],
};

const intent = (
    after: unknown,
    status: IntentDetail['status'] = 'pending'
): IntentDetail => ({
    id: 'i1',
    actionId: 'rules.propose-mechanic',
    channel: 'chat',
    summary: 'New mechanic: Fatigue',
    status,
    expiresAt: '2099-01-01T00:00:00Z',
    targets: [],
    preview: {
        summary: 'New mechanic: Fatigue',
        targets: [],
        warnings: ['Two mechanics give an extra turn'],
        preconditions: null,
        effects: [],
        changes: [
            {
                target: { domain: 'rules', id: 'c1', name: 'Fatigue' },
                path: '$mechanic',
                before: null,
                after: after as never,
            },
        ],
    },
});

const card = (detail: IntentDetail) =>
    renderWithIntl(
        <AssistantIntentCard
            campaignId="c1"
            intent={detail}
            onConfirm={vi.fn()}
            onReject={vi.fn()}
            onRefine={vi.fn()}
        />,
        { locale: 'en', namespaces: ['common', 'ai'] }
    );

describe('a drafted mechanic on the card', () => {
    it('reads as sentences with the scale and the warning', async () => {
        const { container } = await card(intent(view));

        expect(screen.getByText('When a battle starts')).toBeTruthy();
        expect(screen.getByText('From 0 to 5')).toBeTruthy();
        expect(screen.getByText('Fires: 100%')).toBeTruthy();
        expect(
            screen.getByText('Two mechanics give an extra turn')
        ).toBeTruthy();
        expect(screen.getByText('New mechanic')).toBeTruthy();
        expect(container.querySelector('pre')).toBeNull();
        expect(
            screen.getByText('x'.repeat(200)).closest('.break-words')
        ).toBeTruthy();
        expect(
            screen.queryByRole('link', { name: 'Open in mechanics' })
        ).toBeNull();
    });

    it('links to the mechanics once applied', async () => {
        await card(intent(view, 'applied'));

        expect(
            screen
                .getByRole('link', { name: 'Open in mechanics' })
                .getAttribute('href')
        ).toBe('/campaigns/c1/dm/rules/mechanics?section=customMechanics');
    });

    it('shows JSON when `after` is something else', async () => {
        const { container } = await card(intent({ sections: 'no' }));

        expect(container.querySelector('pre')).toBeTruthy();
        expect(container.textContent).toContain('"sections": "no"');
    });
});

describe('the way in', () => {
    const draftOf = async (ask?: string) => {
        const page = await AssistantPage({
            params: Promise.resolve({ id: 'c1' }),
            searchParams: Promise.resolve({ ask }),
        });

        return (page.props as { draft?: string }).draft;
    };

    it('takes only the known word from the address', async () => {
        expect(await draftOf('mechanic')).toBe('mechanic');
        expect(await draftOf('Delete everything')).toBeUndefined();
        expect(await draftOf()).toBeUndefined();
    });

    const composer = (
        props: { mode: 'scenario' | 'live'; draft?: 'mechanic' },
        onSend = vi.fn()
    ) =>
        renderWithIntl(
            <AiComposer
                {...props}
                busy={false}
                focusLabel={null}
                actions={{ onSend, onStop: vi.fn(), onClearFocus: vi.fn() }}
            />,
            { locale: 'en', namespaces: ['common', 'ai'] }
        );

    const box = () => screen.getByRole<HTMLTextAreaElement>('textbox');

    it('fills the box and sends nothing', async () => {
        const onSend = vi.fn();

        await composer({ mode: 'scenario', draft: 'mechanic' }, onSend);

        expect(box().value).toBe('New mechanic: ');
        expect(onSend).not.toHaveBeenCalled();
    });

    it('the quick prompt fills the box too', async () => {
        const onSend = vi.fn();

        await composer({ mode: 'scenario' }, onSend);

        expect(box().value).toBe('');
        fireEvent.click(screen.getByRole('button', { name: 'New mechanic' }));
        expect(box().value).toBe('New mechanic: ');
        expect(onSend).not.toHaveBeenCalled();
    });

    it('keeps what was typed and adds the start below it', async () => {
        await composer({ mode: 'scenario' });

        fireEvent.change(box(), { target: { value: 'Half a thought' } });
        fireEvent.click(screen.getByRole('button', { name: 'New mechanic' }));

        expect(box().value).toBe('Half a thought\nNew mechanic: ');
    });

    it('is not offered during play', async () => {
        await composer({ mode: 'live' });

        expect(
            screen.queryByRole('button', { name: 'New mechanic' })
        ).toBeNull();
    });
});
