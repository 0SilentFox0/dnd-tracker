// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

vi.mock('@/lib/hooks/scenario', () => ({
    useScenarioPages: () => ({
        data: [
            { id: 'sc1', kind: 'scene', title: 'Монастир' },
            { id: 'sc2', kind: 'scene', title: 'Ліс' },
        ],
    }),
    useScenarioPage: (_c: string, id: string | null) => ({
        data: id
            ? {
                  content: {
                      sections: [
                          { id: 's1', title: 'Собор' },
                          { id: 's2', title: 'Дзвіниця' },
                      ],
                  },
              }
            : undefined,
    }),
}));
vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        value,
        onValueChange,
        options,
        'aria-label': ariaLabel,
    }: {
        value: string;
        onValueChange: (v: string) => void;
        options: { value: string; label: string }[];
        'aria-label'?: string;
    }) => (
        <select
            aria-label={ariaLabel}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            <option value="">—</option>
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

import { SectionPanel } from '@/components/scenario/editor/inspector/SectionPanel';
import { RevealSettings } from '@/components/scenario/editor/rows/RevealSettings';
import { render } from '@/components/ui/__tests__/uk-intl';
import type { ScenarioContent } from '@/types/campaign/scenario';

afterEach(cleanup);

const setup = (rule?: Parameters<typeof RevealSettings>[0]['rule']) => {
    const onChange = vi.fn();

    render(
        <RevealSettings
            campaignId="c"
            rule={rule}
            revealed={false}
            onChange={onChange}
            onToggleRevealed={vi.fn()}
        />
    );

    return onChange;
};

function Chapter() {
    const [content, setContent] = useState<ScenarioContent>({
        legend: [],
        sections: [{ id: 'h1', title: 'h', played: false, rows: [] }],
    });

    return (
        <SectionPanel
            campaignId="c"
            page={{ id: 'p', kind: 'hero' }}
            target={{
                section: content.sections[0],
                number: '1',
                rowId: null,
            }}
            setContent={setContent}
        />
    );
}

// the icon picker has buttons with the same names
const select = (name: string) =>
    screen.getByRole<HTMLSelectElement>('combobox', { name });

const pick = (name: string, value: string) =>
    fireEvent.change(select(name), { target: { value } });

const valueOf = (name: string) => select(name).value;

describe('RevealSettings', () => {
    it('keeps the picked scene while the chapter takes the reset rule', () => {
        render(<Chapter />);

        pick('Коли відкрити гравцеві', 'afterSection');
        pick('Сцена', 'sc2');

        expect(valueOf('Сцена')).toBe('sc2');

        pick('Розділ сцени', 's2');
        pick('Сцена', 'sc1');

        expect(valueOf('Сцена')).toBe('sc1');
    });

    it('режим → сцена → розділ: onChange лише з обраним розділом', () => {
        const onChange = setup();

        fireEvent.change(screen.getByLabelText('Коли відкрити гравцеві'), {
            target: { value: 'afterSection' },
        });
        expect(onChange).not.toHaveBeenCalled();
        expect(screen.getByLabelText('Сцена')).toBeTruthy();

        fireEvent.change(screen.getByLabelText('Сцена'), {
            target: { value: 'sc2' },
        });
        expect(onChange).toHaveBeenLastCalledWith({ mode: 'manual' });

        fireEvent.change(screen.getByLabelText('Розділ сцени'), {
            target: { value: 's2' },
        });
        expect(onChange).toHaveBeenLastCalledWith({
            mode: 'afterSection',
            pageId: 'sc2',
            sectionId: 's2',
        });
    });

    it('повернення до «Вручну» скидає правило', () => {
        const onChange = setup({
            mode: 'afterSection',
            pageId: 'sc1',
            sectionId: 's1',
        });

        fireEvent.change(screen.getByLabelText('Коли відкрити гравцеві'), {
            target: { value: 'manual' },
        });
        expect(onChange).toHaveBeenCalledWith({ mode: 'manual' });
    });

    it('наявне правило показує сцену й розділ', () => {
        setup({ mode: 'afterSection', pageId: 'sc1', sectionId: 's2' });

        expect(
            (screen.getByLabelText('Сцена') as HTMLSelectElement).value
        ).toBe('sc1');
        expect(
            (screen.getByLabelText('Розділ сцени') as HTMLSelectElement).value
        ).toBe('s2');
    });
});
