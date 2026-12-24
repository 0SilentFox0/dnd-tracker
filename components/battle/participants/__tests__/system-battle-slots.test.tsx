// @vitest-environment happy-dom

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { HeroStatesPanel } from '@/components/battle/participants/hero/HeroStatesPanel';
import { ParticipantRow } from '@/components/battle/participants/ParticipantRow';
import { systemUiOf } from '@/components/systems';
import { TooltipProvider } from '@/components/ui/tooltip';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import type { HpLabel } from '@/lib/utils/rules/systems/types';
import { withDeathSaves } from '@/systems/deathsaves/rules/state';

enableRealIntl();

afterEach(cleanup);

const view = {
    exact: true,
    acText: null,
    poolText: null,
    hpLabel: { prefix: null } as HpLabel,
    current: false,
    marked: false,
};

const renderRow = (system?: string) => {
    const { wrapper, me } = fakeScene({ system });

    const downed = withDeathSaves(me, {
        successes: 1,
        failures: 2,
        stable: false,
    });

    render(
        <TooltipProvider>
            <ParticipantRow
                participant={downed}
                effects={[]}
                view={view}
                impact={null}
                onSelect={() => undefined}
                badges={systemUiOf(system ?? 'dnd5e').battle.badges}
            />
        </TooltipProvider>,
        { wrapper }
    );
};

describe('battle slots in the participant row', () => {
    it('ParticipantRow: death save pips come from the d20 badges only', () => {
        renderRow();
        expect(screen.queryByText('Кидки смерті')).not.toBeNull();
        cleanup();

        renderRow('wfrp');
        expect(screen.queryByText('Кидки смерті')).toBeNull();
    });

    it('HeroStatesPanel: the condition test slot exists for wfrp only', () => {
        expect(systemUiOf('wfrp').battle.ConditionTestPanel).toBeDefined();
        expect(systemUiOf('dnd5e').battle.ConditionTestPanel).toBeUndefined();

        const { wrapper, me } = fakeScene();

        render(<HeroStatesPanel hero={me} round={1} />, { wrapper });
        expect(screen.queryByText(/Спробувати зняти/)).toBeNull();
    });
});
