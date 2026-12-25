// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiProviderCard } from '@/components/ai';

const actions = () => ({
    onSave: vi.fn(() => Promise.resolve(true)),
    onModel: vi.fn(),
    onDelete: vi.fn(),
});

describe('AiProviderCard', () => {
    afterEach(cleanup);

    it('без ключа: поле і кнопка збереження; ключ передається обрізаним', () => {
        const a = actions();

        render(
            <AiProviderCard
                provider="anthropic"
                credential={null}
                actions={a}
                pending={false}
            />
        );
        fireEvent.change(screen.getByLabelText('ai.provider.apiKey'), {
            target: { value: '  sk-ant-123456789 ' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'ai.provider.verifyAndSave' })
        );
        expect(a.onSave).toHaveBeenCalledWith('sk-ant-123456789', null);
    });

    it('з ключем: показує лише маску, кнопка видалення', () => {
        render(
            <AiProviderCard
                provider="anthropic"
                credential={{
                    provider: 'anthropic',
                    last4: 'a1b2',
                    defaultModel: null,
                    updatedAt: '2026-10-21T00:00:00Z',
                }}
                actions={actions()}
                pending={false}
            />
        );
        expect(screen.getByText('…a1b2')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'common.actions.delete' })
        ).toBeTruthy();
    });

    it.each([
        [false, 'sk-ant-123456789'],
        [true, ''],
    ])('a save answered %s leaves "%s" in the field', async (ok, left) => {
        const onSave = vi.fn(() => Promise.resolve(ok));

        render(
            <AiProviderCard
                provider="anthropic"
                credential={null}
                actions={{ ...actions(), onSave }}
                pending={false}
            />
        );

        const field = screen.getByLabelText(
            'ai.provider.apiKey'
        ) as HTMLInputElement;

        fireEvent.change(field, { target: { value: 'sk-ant-123456789' } });
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', {
                    name: 'ai.provider.verifyAndSave',
                })
            );
        });

        expect(field.value).toBe(left);
    });
});
