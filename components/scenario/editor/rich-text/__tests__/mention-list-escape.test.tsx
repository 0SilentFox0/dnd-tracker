// @vitest-environment happy-dom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MentionList } from '../MentionList';

afterEach(cleanup);

describe('MentionList Escape', () => {
    it('hears the key ahead of a document capture listener', () => {
        const radix = vi.fn();

        const onEscape = vi.fn((e: KeyboardEvent) => e.stopPropagation());

        document.addEventListener('keydown', radix, true);
        render(<MentionList items={[]} command={vi.fn()} onEscape={onEscape} />);

        fireEvent.keyDown(document.body, { key: 'Escape' });

        expect(onEscape).toHaveBeenCalledOnce();
        expect(radix).not.toHaveBeenCalled();
        document.removeEventListener('keydown', radix, true);
    });
});
