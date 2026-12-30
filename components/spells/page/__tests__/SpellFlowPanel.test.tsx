// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SpellFlowPanel } from '../SpellFlowPanel';
import { NS, spell } from './fixtures';

import { campaignRulesWrapper } from '@/components/spells/__tests__/campaign-rules-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { spellFlowModel } from '@/lib/utils/spells/flow-model';
import type { Spell } from '@/types/content/spells';

enableRealIntl();

afterEach(cleanup);

const Rules = campaignRulesWrapper();

const render = (s: Spell) =>
    renderWithIntl(
        <Rules>
            <SpellFlowPanel flow={spellFlowModel(s)} />
        </Rules>,
        { locale: 'en', namespaces: NS }
    );

describe('SpellFlowPanel', () => {
    it('shows only the no-rules line for manual spells', async () => {
        const { container } = await render(
            spell({ executionMode: 'manual', dice: 0, spellEffects: [] })
        );

        expect(container).toHaveTextContent('no automated rules');
        expect(container.querySelectorAll('ol')).toHaveLength(0);
    });

    it('splits effect into two insets for save spells', async () => {
        const { container } = await render(
            spell({
                resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
            })
        );

        expect(container.querySelectorAll('.ds-inset')).toHaveLength(2);
        expect(container).toHaveTextContent('Save succeeds');
        expect(container).toHaveTextContent('Save fails');
    });

    it('lists empty categories in one muted line', async () => {
        const { container } = await render(spell());

        const lines = [...container.querySelectorAll('p')].filter((p) =>
            p.textContent?.startsWith('No effects of this kind')
        );

        expect(lines).toHaveLength(1);
        expect(lines[0]).toHaveTextContent('conditions, zones, summons, movement');
    });

    it('renders a systemTest step without crashing', async () => {
        const { container } = await render(
            spell({ resolution: { kind: 'systemTest', test: 'agility' } })
        );

        expect(container).toHaveTextContent('Test: agility');
    });

    it('keeps a very long trigger inside a breakable container', async () => {
        const long = 'w'.repeat(1000);

        const { container } = await render(
            spell({
                cost: 'reaction',
                casting: { trigger: long },
            } as Partial<Spell>)
        );

        expect(container).toHaveTextContent(long);
        expect(container.querySelector('.break-words')).not.toBeNull();
        expect(container.querySelector('.min-w-0')).not.toBeNull();
    });
});
