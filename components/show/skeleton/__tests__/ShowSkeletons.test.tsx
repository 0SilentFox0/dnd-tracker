// @vitest-environment happy-dom
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { DeckEditorSkeleton } from '../DeckEditorSkeleton';
import { DeckListSkeleton } from '../DeckListSkeleton';
import { ShowSkeletonViewer } from '../show-skeleton-viewer';
import { ShowStageSkeleton } from '../ShowStageSkeleton';

import { resetPlayerViews, usePlayerView } from '@/lib/hooks/common';

afterEach(() => {
    cleanup();
    resetPlayerViews();
});

const slot = (root: Element, name: string) =>
    root.querySelectorAll(`[data-slot="${name}"]`);

it('player stage is the bare immersive stage', () => {
    const { container } = render(<ShowStageSkeleton />);

    expect(slot(container, 'skeleton-show-stage')).toHaveLength(1);
    expect(slot(container, 'skeleton-show-rail')).toHaveLength(0);
    expect(slot(container, 'skeleton-show-bar')).toHaveLength(0);
});

it('DM host stage adds the control bar and the console rail', () => {
    const { container } = render(
        <ShowSkeletonViewer isDM>
            <ShowStageSkeleton />
        </ShowSkeletonViewer>
    );

    expect(slot(container, 'skeleton-show-stage')).toHaveLength(1);
    expect(slot(container, 'skeleton-show-bar')).toHaveLength(1);
    expect(slot(container, 'skeleton-show-rail')).toHaveLength(1);
});

it('DM in player view gets the stage without the console', () => {
    const { result } = renderHook(() =>
        usePlayerView({ kind: 'show', id: 'c1' })
    );

    act(() => result.current.set(true));

    const { container } = render(
        <ShowSkeletonViewer isDM campaignId="c1">
            <ShowStageSkeleton />
        </ShowSkeletonViewer>
    );

    expect(slot(container, 'skeleton-show-stage')).toHaveLength(1);
    expect(slot(container, 'skeleton-show-bar')).toHaveLength(0);
    expect(slot(container, 'skeleton-show-rail')).toHaveLength(0);
});

it('DM skeleton sits inside the player-view guard and uses same-unit rail breakpoints', () => {
    const { container } = render(
        <ShowSkeletonViewer isDM campaignId="c1">
            <ShowStageSkeleton />
        </ShowSkeletonViewer>
    );

    const status = container.querySelector('[role="status"]');

    expect(status?.closest('[data-pv-stage]')).not.toBeNull();
    expect(status?.className).toContain(
        'min-[1280px]:grid-cols-[minmax(0,1fr)_380px]'
    );
    expect(status?.className).not.toContain('xl:grid-cols');
});

it('deck editor mirrors header, filmstrip, canvas and inspector', () => {
    const { container } = render(<DeckEditorSkeleton />);

    expect(slot(container, 'skeleton-editor-header')).toHaveLength(1);
    expect(slot(container, 'skeleton-canvas')).toHaveLength(1);
    expect(slot(container, 'skeleton-slide')).toHaveLength(6);
    expect(container.querySelectorAll('.ds-panel')).toHaveLength(1);
});

it('deck list shows a header and a grid of deck cards', () => {
    const { container } = render(<DeckListSkeleton />);

    expect(slot(container, 'skeleton-page-header')).toHaveLength(1);
    expect(slot(container, 'skeleton-deck-card')).toHaveLength(3);
});
