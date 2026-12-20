// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Portrait } from '../Portrait';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';

afterEach(cleanup);

const participant = () => {
    const b = createMockParticipant();

    return { ...b, basicInfo: { ...b.basicInfo, avatar: '/a.png' } };
};

describe('Portrait camera', () => {
    it('renders a video attached to the feed, mirrored for the local one', () => {
        const detach = vi.fn();

        const attach = vi.fn(() => detach);

        const { container, unmount } = render(
            <Portrait
                participant={participant()}
                camera={{ attach, mirrored: true, isDM: false }}
            />
        );

        const video = container.querySelector('video');

        expect(video).not.toBeNull();
        expect(video?.className).toContain('-scale-x-100');
        expect(container.querySelector('img')).toBeNull();
        expect(attach).toHaveBeenCalledWith(video);

        unmount();
        expect(detach).toHaveBeenCalled();
    });

    it('falls back to the avatar without a feed', () => {
        const { container } = render(<Portrait participant={participant()} />);

        expect(container.querySelector('video')).toBeNull();
        expect(container.querySelector('img')).not.toBeNull();
    });

    it('detaches the old feed and attaches the new one on change', () => {
        const detachA = vi.fn();

        const detachB = vi.fn();

        const a = {
            attach: vi.fn(() => detachA),
            mirrored: false,
            isDM: false,
        };

        const b = {
            attach: vi.fn(() => detachB),
            mirrored: false,
            isDM: false,
        };

        const { rerender } = render(
            <Portrait participant={participant()} camera={a} />
        );

        rerender(<Portrait participant={participant()} camera={a} />);
        expect(a.attach).toHaveBeenCalledOnce();

        rerender(<Portrait participant={participant()} camera={b} />);
        expect(detachA).toHaveBeenCalledOnce();
        expect(b.attach).toHaveBeenCalledOnce();
    });
});
