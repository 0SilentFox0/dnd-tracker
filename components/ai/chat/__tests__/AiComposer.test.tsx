// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiComposer } from '@/components/ai/chat/AiComposer';

const onSend = vi.fn();

const actions = { onSend, onStop: vi.fn(), onClearFocus: vi.fn() };

const box = () => screen.getByRole('textbox') as HTMLTextAreaElement;

describe('AiComposer', () => {
    afterEach(cleanup);

    it('keeps the typed message while the thread is held by an earlier run', () => {
        render(
            <AiComposer
                mode="scenario"
                busy={false}
                blocked
                focusLabel={null}
                actions={actions}
            />
        );

        fireEvent.change(box(), { target: { value: 'a long question' } });
        fireEvent.keyDown(box(), { key: 'Enter' });

        expect(onSend).not.toHaveBeenCalled();
        expect(box().value).toBe('a long question');
    });
});
