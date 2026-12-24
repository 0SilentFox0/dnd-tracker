// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellFormPowerFields } from '@/components/spells/form/fields/SpellFormPowerFields';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { defaultSpellForm } from '@/lib/utils/spells/model/form';

afterEach(cleanup);

describe('SpellFormPowerFields utility', () => {
    it('keeps the system magic fields for a utility spell', () => {
        mockMatchMedia(false);
        render(
            <SpellFormPowerFields
                formData={{ ...defaultSpellForm(), executionMode: 'utility' }}
                setFormData={vi.fn()}
                utility
                magic={{
                    conditions: [] as never,
                    Fields: () => <p>magic-fields</p>,
                    normalise: vi.fn(),
                }}
            />
        );

        expect(screen.getByText('magic-fields')).toBeTruthy();
    });
});
