import { describe, expect, it, vi } from 'vitest';

import { onChange } from '../on-change';

describe('onChange', () => {
    it('builds once for the same arguments and again for any other', () => {
        const build = vi.fn();

        const set = onChange((list: number[], scale: number) => void build(list, scale));

        const list = [1];

        set(list, 2);
        set(list, 2);
        expect(build).toHaveBeenCalledTimes(1);

        set(list, 3);
        set([1], 3);
        set(list, 2);
        expect(build).toHaveBeenCalledTimes(4);
    });
});
