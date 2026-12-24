import { expect, it } from 'vitest';

import { array, num, object, str } from '../json-read';

it('keeps a value of the asked type and reads anything else as empty', () => {
    expect(object({ a: 1 })).toEqual({ a: 1 });
    expect(object([1])).toEqual({});
    expect(array([1])).toEqual([1]);
    expect(array({ 0: 1 })).toEqual([]);
    expect(str('a')).toBe('a');
    expect(str(1)).toBe('');
    expect(num(0)).toBe(0);
    expect(num('1')).toBeUndefined();
    expect(num(Infinity)).toBeUndefined();
});
