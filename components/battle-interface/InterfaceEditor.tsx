'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { ActionOrder } from './ActionOrder';
import { BlockContent } from './BlockContent';
import { BlockPreview } from './BlockPreview';
import { BATTLE_SCREEN } from './screen';

import { BattleSceneProvider } from '@/components/battle/scene/BattleSceneProvider';
import { HudSlotTargetsContext } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { LayoutEditorPage } from '@/components/interface-editor/LayoutEditorPage';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { usePreviewScene } from '@/lib/hooks/battle';
import {
    HudPartsContext,
    useLayoutEditor,
} from '@/lib/hooks/battle-interface';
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

    const te = useTranslations('interfaceEditor');

    const editor = useLayoutEditor(campaignId, BATTLE_SCREEN);

    const scene = usePreviewScene(campaignId, rules, editor.view.viewer);

    const actionOrder = <ActionOrder editor={editor} />;

    const { resolved, viewer } = editor.view;

    // as in battle, a timer block takes the timer off the hero
    const timer = !!(resolved?.placed.timer || resolved?.placed['timer~2']);

    // a new object would redraw every preview, past its memo
    const targets = useMemo(() => ({ timer }), [timer]);

    // the standard battle has no grid, so no panels tile
    const panels =
        editor.draft.standard || !resolved
            ? []
            : listedPanels(editor.draft.blocks, viewer, resolved.folded);

    return (
        <BattleSceneProvider value={scene}>
            <HudPartsContext value={editor.draft.parts}>
                <HudSlotTargetsContext value={targets}>
                    <LayoutEditorPage
                        campaignId={campaignId}
                        editor={editor}
                        text={{
                            title: t('title'),
                            warnOff: te('editor.warnOff'),
                            nameOf: (id) => t(`blocks.${id}`),
                            describe: (id) => te(`about.${id}`),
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
                            blocks: {
                                dock: actionOrder,
                                dm: <BlockContent editor={editor} block="dm" />,
                                menu: <BlockContent editor={editor} block="menu" />,
                                palette: (
                                    <BlockContent editor={editor} block="palette" />
                                ),
                            },
                            compact: actionOrder,
                        }}
                    />
                </HudSlotTargetsContext>
            </HudPartsContext>
        </BattleSceneProvider>
    );
}
