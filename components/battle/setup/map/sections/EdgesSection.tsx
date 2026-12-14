'use client';

import {
    DoorToolOptions,
    EDGE_TOOLS,
    ToolButtons,
} from '../shared/MapToolButtons';

import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import type { BattleMapEditor } from '@/lib/hooks/battles';

export function EdgesSection({ editor }: { editor: BattleMapEditor }) {
    return (
        <div className="space-y-2">
            <OnboardingHint id="dm.map-walls" />
            <ToolButtons
                tools={EDGE_TOOLS}
                tool={editor.state.tool}
                onPick={editor.actions.setTool}
            />
            <DoorToolOptions editor={editor} />
        </div>
    );
}
