// @vitest-environment happy-dom

import { type ReactNode } from 'react';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/components/audio/AudioDock', () => ({ AudioDock: () => null }));
vi.mock('@/components/soundboard/SoundboardPanel', () => ({
    SoundboardPanel: () => null,
}));

import { MazeViewProvider } from '../view/MazeViewProvider';

import '@/components/systems/registry';
import { DmToolsDrawer } from '@/components/battle/dm/tools/DmToolsDrawer';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { ParticipantSide } from '@/lib/constants/battle';
import { useDmParticipantActions } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';

enableRealIntl();

afterEach(cleanup);

const dialogs = {
    addParticipant: {
        open: false,
        setOpen: vi.fn(),
        show: vi.fn(),
        defaultReserved: false,
        showReserved: vi.fn(),
    },
};

function DmDrawer() {
    const dm = useDmParticipantActions({ onChangeHp: vi.fn() });

    return (
        <DmToolsDrawer
            dm={dm}
            dialogs={dialogs}
            onOpen={{ castSpell: vi.fn(), plan: vi.fn() }}
        />
    );
}

function dmScene() {
    const map = mazeMap(
        {
            illusionSwap: {
                pairs: [
                    {
                        a: 'me',
                        b: 'ally',
                        aSees: { name: 'Вампір' },
                        bSees: { name: 'Верховний лич' },
                    },
                ],
            },
        },
        8,
        6
    );

    const s = fakeScene({ isDM: true, map });

    const Wrapper = ({ children }: { children: ReactNode }) => (
        <s.wrapper>
            <MazeViewProvider>{children}</MazeViewProvider>
        </s.wrapper>
    );

    return { Wrapper };
}

describe('позначка підміни в інтерфейсі ДМ', () => {
    it('список учасників: обидва партнери з маскою', () => {
        const { Wrapper } = dmScene();

        render(<ParticipantList side={ParticipantSide.ALLY} />, {
            wrapper: Wrapper,
        });

        expect(screen.getAllByLabelText('Підміна')).toHaveLength(2);
    });

    it('панель ДМ: рядки партнерів з маскою, гоблін без', () => {
        const { Wrapper } = dmScene();

        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ activeTab: 'party' })
        );

        render(<DmDrawer />, { wrapper: Wrapper });

        expect(screen.getAllByLabelText('Підміна')).toHaveLength(2);
    });
});
