// @vitest-environment happy-dom
import { cleanup, fireEvent, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MalignantToggle } from '@/systems/wfrpmagic/ui/spells/MalignantToggle';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { useMalignantToggle } from '@/systems/wfrpmagic/hooks/useMalignantToggle';
import { useFateReaction } from '@/systems/wfrp/hooks/useFateReaction';
import { useMountedSwitch } from '@/systems/wfrp/hooks/useMountedSwitch';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

afterEach(cleanup);

function setup() {
    const scene = fakeScene({ system: 'wfrp' });

    scene.battle.rules = {
        ...scene.battle.rules,
        edition: { preset: 'canon5e' },
    } as typeof scene.battle.rules;

    const { system } = scene.value.actions;

    const inFlight = (action: string | null) =>
        Object.assign(system, {
            isPending: action !== null,
            variables: action && { action, body: {} },
        });

    return { ...scene, system, inFlight };
}

describe('pending state of the wfrp battle actions', () => {
    it.each<[string, (hero: BattleParticipant) => boolean]>([
        ['malignant', (hero) => useMalignantToggle(hero).isPending],
        ['mounted', (hero) => useMountedSwitch(hero).isPending],
        ['fate-reaction', () => useFateReaction().isSubmitting],
    ])('%s is pending only while its own action runs', (action, usePending) => {
        const { me, wrapper, inFlight } = setup();

        const { result, rerender } = renderHook(() => usePending(me), {
            wrapper,
        });

        expect(result.current).toBe(false);

        inFlight('channel');
        rerender();
        expect(result.current).toBe(false);

        inFlight(action);
        rerender();
        expect(result.current).toBe(true);

        inFlight(null);
        rerender();
        expect(result.current).toBe(false);
    });

    it('a pressed toggle is disabled until the answer, so a second press sends nothing', () => {
        const { me, wrapper, system, inFlight } = setup();

        const { rerender } = render(<MalignantToggle participant={me} />, {
            wrapper,
        });

        const button = screen.getByRole('button');

        expect(button).toBeEnabled();
        fireEvent.click(button);

        inFlight('malignant');
        rerender(<MalignantToggle participant={me} />);

        expect(button).toBeDisabled();
        fireEvent.click(button);
        expect(system.mutate).toHaveBeenCalledTimes(1);

        inFlight(null);
        rerender(<MalignantToggle participant={me} />);
        expect(button).toBeEnabled();
    });
});
