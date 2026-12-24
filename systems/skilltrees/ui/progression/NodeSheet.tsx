import { useTranslations } from 'next-intl';

import { HUD_SURFACE } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useAbilityText } from '@/lib/hooks/abilities';
import { useLastDefined } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { SheetTarget } from '@/systems/skilltrees/hooks';
import type { CharacterProgressionDto } from '@/systems/skilltrees/rules/progression/dto';
import { nodeLabel } from '@/systems/skilltrees/rules/progression/labels';
import { BRANCH_MIN_LEVEL } from '@/systems/skilltrees/rules/tree';

export type { SheetTarget };

export function NodeSheet({
    target,
    dto,
    actions,
}: {
    target: SheetTarget | null;
    dto: CharacterProgressionDto;
    actions: {
        onClose: () => void;
        onLearn?: (nodeId: string) => void;
        onUnlearn?: (nodeId: string) => void;
        pending: boolean;
    };
}) {
    const t = useTranslations('skillTree.node');

    const tr = useTranslator('skillTree');

    const abilityText = useAbilityText();

    const shown = useLastDefined(target);

    if (!shown) return null;

    const { node, state, reason } = shown;

    const { title, tag, skillName } = nodeLabel(node, dto, tr);

    const skill = node.skillId ? dto.skills[node.skillId] : undefined;

    const { onLearn, onUnlearn } = actions;

    const footer =
        state === 'available' && onLearn ? (
            <Button
                onClick={() => onLearn(node.nodeId)}
                disabled={actions.pending}
            >
                {t('learn')}
            </Button>
        ) : state === 'learned' && onUnlearn ? (
            <Button
                variant="outline"
                onClick={() => onUnlearn(node.nodeId)}
                disabled={actions.pending}
            >
                {t('unlearn')}
            </Button>
        ) : undefined;

    return (
        <Presence show={!!target}>
            {(open) => (
                <ResponsiveDialog
                    open={open}
                    onOpenChange={(o) => !o && actions.onClose()}
                    title={title}
                    description={tag}
                    footer={footer}
                    className={HUD_SURFACE}
                >
                    {skill ? (
                        <div className="space-y-2 text-sm">
                            {skill.summary.length > 0 && (
                                <p className="text-hud-ink">
                                    {abilityText.flowsText(skill.summary)}
                                </p>
                            )}
                            {skill.description && (
                                <p className="whitespace-pre-line">
                                    {skill.description}
                                </p>
                            )}
                        </div>
                    ) : (
                        !skillName &&
                        (node.kind === 'branchLevel' ||
                            node.kind === 'racial') && (
                            <p className="text-sm italic">{t('unassigned')}</p>
                        )
                    )}
                    {state === 'locked' && reason && (
                        <p className="mt-3 text-sm text-hud-danger">
                            {tr(`reasons.${reason}`, {
                                level: BRANCH_MIN_LEVEL.expert,
                            })}
                        </p>
                    )}
                </ResponsiveDialog>
            )}
        </Presence>
    );
}
