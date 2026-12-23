// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioAiPanel } from '../ScenarioAiPanel';

vi.mock('@/components/ai', () => ({
    AiPanel: () => <textarea data-testid="prompt" />,
    AiProposalCard: () => null,
    AiResizeHandle: () => null,
}));
vi.mock('@/components/ai/assistant/AssistantReview', () => ({
    AssistantReview: () => null,
}));
vi.mock('@/lib/hooks/ai', () => ({
    useAiPanelWidth: () => ({ width: 400 }),
}));
vi.mock('@/lib/hooks/common', () => ({
    DESKTOP_QUERY: 'q',
    useMediaQuery: () => true,
}));

afterEach(cleanup);

describe('ScenarioAiPanel Escape', () => {
    it('closes only for Escape pressed inside the sheet', () => {
        const onClose = vi.fn();

        render(
            <>
                <input data-testid="editor" />
                <ScenarioAiPanel
                    campaignId="c"
                    mode="scenario"
                    page={{} as never}
                    focus={{ value: undefined, onClear: () => {} }}
                    proposals={{ data: {} as never, showPending: false }}
                    sheet={{ open: true, container: null, onClose }}
                />
            </>
        );

        fireEvent.keyDown(screen.getByTestId('editor'), { key: 'Escape' });
        expect(onClose).not.toHaveBeenCalled();

        fireEvent.keyDown(screen.getByTestId('prompt'), { key: 'Escape' });
        expect(onClose).toHaveBeenCalledOnce();
    });
});
