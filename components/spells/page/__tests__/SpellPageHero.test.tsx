// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellPageHero } from '../SpellPageHero';
import { NS, spell } from './fixtures';

import { ContentAccessProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { spellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell } from '@/types/content/spells';

enableRealIntl();

afterEach(cleanup);

const render = (s: Spell, canEdit = true, moveToGroup = vi.fn()) =>
    renderWithIntl(
        <ContentAccessProvider canEdit={canEdit}>
            <SpellPageHero
                spell={s}
                card={spellCardModel(s)}
                groups={[]}
                hrefs={{
                    edit: '/campaigns/c1/dm/spells/s1/edit',
                    print: '/campaigns/c1/dm/print/spells?spell=s1',
                }}
                actions={{ moveToGroup }}
            />
        </ContentAccessProvider>,
        { locale: 'en', namespaces: NS }
    );

describe('SpellPageHero', () => {
    it('falls back to the spell icon when there is no image', async () => {
        const { container } = await render(spell({ icon: null }));

        expect(container.querySelector('svg')).not.toBeNull();
        expect(container.querySelector('img')).toBeNull();
    });

    it('states concentration and ritual even when false', async () => {
        const { container } = await render(spell());

        expect(container).toHaveTextContent('No concentration');
        expect(container).toHaveTextContent('Not a ritual');
    });

    it('links edit and print', async () => {
        await render(spell());

        expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
            'href',
            '/campaigns/c1/dm/spells/s1/edit'
        );
        expect(screen.getByRole('link', { name: 'Print' })).toHaveAttribute(
            'target',
            '_blank'
        );
    });

    it('hides edit and print for a player', async () => {
        await render(spell(), false);

        expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull();
        expect(screen.queryByRole('link', { name: 'Print' })).toBeNull();
    });

    it('removes the spell from its group', async () => {
        const moveToGroup = vi.fn();

        await render(
            spell({
                spellGroup: { id: 'g', name: 'Evocation' },
            } as Partial<Spell>),
            true,
            moveToGroup
        );

        fireEvent.keyDown(screen.getByRole('button', { name: 'Spell actions' }), {
            key: 'Enter',
        });
        fireEvent.click(
            await screen.findByRole('menuitem', { name: 'Remove from group' })
        );

        expect(moveToGroup).toHaveBeenCalledWith('s1', null);
    });

    it('shows the group once in the type line', async () => {
        const { container } = await render(
            spell({
                spellGroup: { id: 'g', name: 'Evocation' },
            } as Partial<Spell>)
        );

        const line = container.querySelector('p');

        expect(line?.textContent?.match(/Evocation/g)).toHaveLength(1);
    });
});
