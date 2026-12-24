// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    system: undefined as { key: string } | undefined,
    props: undefined as unknown,
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: h.system && { system: h.system } }),
}));

vi.mock('@/components/systems', () => ({
    systemUiOf: (key: string) =>
        key === 'homm'
            ? {
                  forms: {
                      abilityFields: [
                          (props: unknown) => {
                              h.props = props;

                              return 'field';
                          },
                      ],
                  },
              }
            : {},
}));

import { CharacterAbilitiesSection } from '../CharacterAbilitiesSection';

const abilities = { data: { personalSkillId: '' }, set: vi.fn() };

const show = (system?: { key: string }) => {
    h.system = system;

    return render(
        <CharacterAbilitiesSection campaignId="c" abilities={abilities} />
    );
};

describe('CharacterAbilitiesSection', () => {
    afterEach(cleanup);

    it('renders the fields of the active modules with the form binding', () => {
        show({ key: 'homm' });

        expect(screen.getByText('field')).toBeTruthy();
        expect(h.props).toEqual({ campaignId: 'c', abilities });
    });

    it('is empty without a module that adds fields and before the rules load', () => {
        expect(show({ key: 'dnd5e' }).container.innerHTML).toBe('');
        cleanup();
        expect(show().container.innerHTML).toBe('');
    });
});
