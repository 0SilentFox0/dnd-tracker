'use client';

import { useTranslations } from 'next-intl';

import { ActionOrder } from './ActionOrder';
import { BlockPreview } from './BlockPreview';
import { BATTLE_SCREEN } from './screen';

import { BattleSceneProvider } from '@/components/battle/scene/BattleSceneProvider';
import { HudSlotTargetsContext } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { LayoutEditorPage } from '@/components/interface-editor/LayoutEditorPage';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { usePreviewScene } from '@/lib/hooks/battle';
import { useLayoutEditor } from '@/lib/hooks/battle-interface';
import { listedPanels } from '@/lib/utils/battle/hud-layout';
import type { Ruleset } from '@/lib/utils/rules/schema';

export function InterfaceEditor({
    campaignId,
    rules,
}: {
    campaignId: string;
    rules: Ruleset;
}) {
    const t = useTranslations('battleInterface');

    const editor = useLayoutEditor(campaignId, BATTLE_SCREEN);

    const scene = usePreviewScene(campaignId, rules, editor.view.viewer);

    const actionOrder = <ActionOrder editor={editor} />;

    const { resolved, viewer } = editor.view;

    // the standard battle has no grid, so no panels tile
    const panels =
        editor.draft.standard || !resolved
            ? []
            : listedPanels(editor.draft.blocks, viewer, resolved.folded);

    return (
        <BattleSceneProvider value={scene}>
            {/* as in battle, a timer block takes the timer off the hero */}
            <HudSlotTargetsContext
                value={{
                    timer: !!(
                        editor.view.resolved?.placed.timer ||
                        editor.view.resolved?.placed['timer~2']
                    ),
                }}
            >
                <LayoutEditorPage
                    campaignId={campaignId}
                    editor={editor}
                    text={{
                        title: t('title'),
                        warnOff: t('editor.warnOff'),
                        nameOf: (id) => t(`blocks.${id}`),
                        describe: (id) => t(`about.${id}`),
                    }}
                    preview={(id, zone, size, look) => (
                        <BlockPreview
                            id={id}
                            zone={zone}
                            size={size}
                            look={look}
                            standard={editor.draft.standard}
                            panels={panels}
                        />
                    )}
                    extras={{
                        notice: (
                            <OnboardingHint
                                id="dm.battle-interface"
                            />
                        ),
                        blocks: { dock: actionOrder },
                        compact: actionOrder,
                    }}
                />
            </HudSlotTargetsContext>
        </BattleSceneProvider>
    );
}
