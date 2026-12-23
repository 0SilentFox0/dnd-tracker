// @vitest-environment happy-dom

import { useState } from 'react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

const broken = vi.hoisted(() => ({ map: false, fx: false, dialog: false }));

vi.mock('@/lib/hooks/common/useMediaQuery', () => ({
    useMediaQuery: () => true,
}));
vi.mock('@/components/battle/map/panels/BattleMapPanel', () => ({
    BattleMapPanel: () => {
        if (broken.map) throw new Error('map');

        return <p>the map</p>;
    },
}));
vi.mock('@/components/fx/BattleFxLayer', () => ({
    BattleFxLayer: () => {
        if (broken.fx) throw new Error('fx');

        return <p>effects</p>;
    },
}));

import '@/components/systems/registry';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { BattleScreen } from '@/components/battle/scene/BattleScreen';
import { BattleSceneContexts, useBattleSceneIntents } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const MAP = { cols: 4, rows: 3, background: null, opacity: 0.3 };

const error = vi.spyOn(console, 'error');

const crashes = () =>
    error.mock.calls.filter((args) => args.some((a) => a instanceof Error))
        .length;

const nextVersion = () => fireEvent.click(screen.getByText('next version'));

/** Republishes the fake scene with the next battle version. */
function Versioned({
    scene,
    children,
}: {
    scene: BattleSceneValue;
    children: React.ReactNode;
}) {
    const [version, setVersion] = useState(5);

    return (
        <BattleSceneContexts
            value={{ ...scene, battle: { ...scene.battle, version } }}
        >
            <button onClick={() => setVersion((v) => v + 1)}>
                next version
            </button>
            {children}
        </BattleSceneContexts>
    );
}

const mount = (
    children: React.ReactNode,
    opts: Parameters<typeof fakeScene>[0] = {}
) => {
    const scene = fakeScene({ isMyTurn: false, map: MAP, ...opts });

    render(<Versioned scene={scene.value}>{children}</Versioned>, {
        wrapper: scene.wrapper,
    });

    return scene;
};

beforeEach(() => {
    window.localStorage.clear();
    Object.assign(broken, { map: false, fx: false, dialog: false });
    error.mockReset();
    error.mockImplementation(() => undefined);
});

afterEach(cleanup);

describe('map boundary', () => {
    it('keeps the battle and offers the list of participants', async () => {
        broken.map = true;

        const { value } = mount(<BattleScreen />);

        expect(screen.getByText('Не вдалося показати карту')).toBeTruthy();
        expect(
            await screen.findByRole('button', { name: 'Журнал' })
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'Показати учасників списком' })
        );

        expect(screen.queryByText('Не вдалося показати карту')).toBeNull();
        expect(screen.getByText(/Вороги ·/)).toBeTruthy();
        expect(value.intents.setMapAim).toHaveBeenCalledWith(null);
    });

    it('mounts the map again on retry', () => {
        broken.map = true;
        mount(<BattleScreen />);

        broken.map = false;
        fireEvent.click(
            screen.getByRole('button', { name: 'Спробувати ще раз' })
        );

        expect(screen.getByText('the map')).toBeTruthy();
    });

    it('mounts the map again with the next battle version', () => {
        broken.map = true;
        mount(<BattleScreen />);

        broken.map = false;
        nextVersion();

        expect(screen.getByText('the map')).toBeTruthy();
    });
});

describe('effects boundary', () => {
    it('drops the effects with one console error and brings them back with the next version', async () => {
        broken.fx = true;
        mount(<BattleScreen />);

        await waitFor(() => expect(crashes()).toBe(1));

        expect(screen.getByText('the map')).toBeTruthy();
        expect(screen.queryByText('effects')).toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();

        broken.fx = false;
        nextVersion();

        expect(await screen.findByText('effects')).toBeTruthy();
        expect(crashes()).toBe(1);
    });
});

describe('dialog boundary', () => {
    function Dialog({ open }: { open: boolean }) {
        if (open && broken.dialog) throw new Error('dialog');

        return open ? <p>dialog</p> : null;
    }

    function Host() {
        const [open, setOpen] = useState(false);

        const { intents } = useBattleSceneIntents();

        return (
            <>
                <button onClick={() => setOpen(true)}>open</button>
                <button onClick={intents.clearAttack}>other</button>
                <p>{open ? 'opened' : 'closed'}</p>
                <DialogBoundary open={open} onClose={() => setOpen(false)}>
                    <Dialog open={open} />
                </DialogBoundary>
            </>
        );
    }

    it('closes a crashed dialog, tells about it and leaves the battle usable', () => {
        broken.dialog = true;

        const { toast, value } = mount(<Host />);

        fireEvent.click(screen.getByText('open'));

        expect(screen.getByText('closed')).toBeTruthy();
        expect(toast.show).toHaveBeenCalledTimes(1);
        expect(toast.show).toHaveBeenCalledWith(
            'У вікні сталася помилка, тому його закрито'
        );

        fireEvent.click(screen.getByText('other'));
        expect(value.intents.clearAttack).toHaveBeenCalled();
    });

    it('opens the dialog again after a crash', () => {
        broken.dialog = true;
        mount(<Host />);

        fireEvent.click(screen.getByText('open'));

        broken.dialog = false;
        fireEvent.click(screen.getByText('open'));

        expect(screen.getByText('dialog')).toBeTruthy();
    });
});
