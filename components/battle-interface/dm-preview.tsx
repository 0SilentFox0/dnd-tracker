'use client';

import { ClipboardList, Dices, Trophy } from 'lucide-react';

import {
    DM_PANEL_CLASS,
    DmToolsView,
} from '@/components/battle/dm/tools/DmToolsView';
import { ToolTile } from '@/components/battle/dm/tools/ToolTile';

const noop = () => {};

/** The DM panel on its battle tab; the real tools load and send, these do not */
export function DmPreview() {
    return (
        <section className={`${DM_PANEL_CLASS} w-full`}>
            <DmToolsView
                tab={{ value: 'battle', set: noop }}
                mode={{ value: 'simple', set: noop }}
                body={{
                    battle: (
                        <>
                            <ToolTile
                                tool="rollInitiative"
                                icon={Dices}
                                onClick={noop}
                            />
                            <ToolTile
                                tool="completeBattle"
                                icon={Trophy}
                                onClick={noop}
                            />
                            <ToolTile
                                tool="battlePlan"
                                icon={ClipboardList}
                                onClick={noop}
                            />
                        </>
                    ),
                    party: null,
                    atmosphere: null,
                    music: null,
                    soundboard: null,
                }}
            />
        </section>
    );
}
