// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/scenario', () => ({ ScenarioPageView: () => null }));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));

import { ScenarioPageContent } from '../ScenarioPageContent';

import type { ScenarioPage } from '@/types/campaign/scenario';

afterEach(cleanup);

const mount = (kind: string, sections: unknown[], onEdit = () => {}) =>
    render(
        <ScenarioPageContent
            campaignId="c"
            page={
                { kind, content: { legend: [], sections } } as unknown as ScenarioPage
            }
            play={undefined}
            reading={{ progress: {} as never, collapse: {} as never }}
            onEdit={onEdit}
        />
    );

describe('a scene without sections in read mode', () => {
    it('says so and offers to edit', () => {
        const onEdit = vi.fn();

        mount('scene', [], onEdit);
        expect(screen.getByText('scenarioDesk.emptyScene')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'scenario.pageBody.edit' })
        );
        expect(onEdit).toHaveBeenCalled();
    });

    it('is absent once there are sections', () => {
        mount('scene', [{ id: 's1' }]);
        expect(screen.queryByRole('button')).toBeNull();
    });
});
