'use client';

import { useTranslations } from 'next-intl';

import type { EditorView } from './ChoicePickers';

import { HudSection } from '@/components/hud/form';
import { ChoicePicker } from '@/systems/d20/ui/hero/choices/picker/ChoicePicker';
import { issueFor } from '@/systems/d20/ui/hero/choices/picker/picker-context';

/** The origin feat of a hero without a background */
export function OriginFeatChoice({
    view: {
        state: { data, set },
        issues,
        heroCtx,
    },
}: {
    view: EditorView;
}) {
    const t = useTranslations('choices');

    const origin = data.feats.find((f) => f.source === 'origin');

    return (
        <HudSection title={t('editor.originFeat')}>
            <ChoicePicker
                choice={{
                    id: 'origin',
                    label: t('editor.originFeat'),
                    level: 1,
                    count: 1,
                    kind: 'feat',
                    featTypes: ['origin'],
                }}
                value={
                    origin
                        ? [
                              {
                                  id: origin.id,
                                  ...(origin.picks && { picks: origin.picks }),
                              },
                          ]
                        : []
                }
                onChange={(list) =>
                    set({
                        ...data,
                        feats: [
                            ...data.feats.filter((f) => f.source !== 'origin'),
                            ...list.map((p) => ({
                                id: p.id,
                                source: 'origin' as const,
                                ...(p.picks && { picks: p.picks }),
                            })),
                        ],
                    })
                }
                ctx={heroCtx}
                error={issueFor(issues, 'feats')}
            />
        </HudSection>
    );
}
