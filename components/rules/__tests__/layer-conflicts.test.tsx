// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LayerConflicts } from '@/components/rules/magic/LayerConflicts';
import { textRef } from '@/lib/i18n/translate/text-ref';

afterEach(cleanup);

describe('LayerConflicts', () => {
    it('translates the name of a ready scale that has none of its own', () => {
        render(
            <LayerConflicts
                conflicts={[
                    {
                        code: 'manaShowsScale',
                        names: [textRef('gameTerms.readyScales.courage')],
                    },
                ]}
            />
        );

        expect(screen.getByRole('listitem').textContent).toContain(
            'gameTerms.readyScales.courage'
        );
        expect(screen.getByRole('listitem').textContent).not.toContain(
            'object'
        );
    });
});
