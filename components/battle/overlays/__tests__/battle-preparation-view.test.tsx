// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BattlePreparationView } from '@/components/battle/overlays/BattlePreparationView';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('BattlePreparationView: старт', () => {
    it('без учасників на полі кнопка вимкнена з підказкою', () => {
        const onStart = vi.fn();

        render(
            <BattlePreparationView
                alliesCount={1}
                enemiesCount={1}
                isDM
                onStartBattle={onStart}
                start={{ pending: false, allowed: false }}
            />
        );

        const button = screen.getByRole('button', {
            name: 'ДО БОЮ!',
        }) as HTMLButtonElement;

        expect(button.disabled).toBe(true);
        expect(
            screen.getByText('Хоча б один учасник має бути на полі')
        ).toBeTruthy();
    });

    it('за наявності учасників на полі старт працює', () => {
        const onStart = vi.fn();

        render(
            <BattlePreparationView
                alliesCount={1}
                enemiesCount={1}
                isDM
                onStartBattle={onStart}
                start={{ pending: false }}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: 'ДО БОЮ!' }));
        expect(onStart).toHaveBeenCalled();
    });

    it('поки склад вантажиться, показує скелетон за кількістю учасників', () => {
        render(
            <BattlePreparationView
                alliesCount={3}
                enemiesCount={20}
                isDM
                onStartBattle={vi.fn()}
                start={{ pending: false }}
                rosterPending
            />
        );

        const lists = screen.getAllByTestId('prep-team-skeleton');

        expect(lists.map((l) => l.children.length)).toEqual([3, 12]);
    });

    it('гравець не бачить лічильників сторін, лише очікування', () => {
        render(
            <BattlePreparationView
                alliesCount={0}
                enemiesCount={0}
                isDM={false}
                onStartBattle={vi.fn()}
                start={{ pending: false }}
            />
        );

        expect(screen.queryByText('0')).toBeNull();
        expect(screen.queryByTestId('prep-team-skeleton')).toBeNull();
        expect(screen.queryByRole('button', { name: 'ДО БОЮ!' })).toBeNull();
    });
});
