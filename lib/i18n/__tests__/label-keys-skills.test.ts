import { describe } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

describe('skills print placement has translations', () => {
    expectLabelKeys('skills', 'print.placement', [
        'branchLevel',
        'outer',
        'middle',
        'inner',
        'racial',
        'ultimate',
        'unplaced',
    ]);
});
