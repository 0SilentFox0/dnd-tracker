'use client';

import { useTranslations } from 'next-intl';

import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { Button } from '@/components/ui/button';
import type { BattleMapEditor } from '@/lib/hooks/battles';

export function MapBackgroundImage({ editor }: { editor: BattleMapEditor }) {
    const t = useTranslations('battleSetup.map');

    const { map } = editor.state;

    const { actions } = editor;

    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <ImageUpload
                    value={map.background ?? ''}
                    onChange={(v) => actions.setBackground(v || null)}
                    label={t('background')}
                    maxSide={2400}
                    placeholder="https://example.com/map.png"
                    allowFile
                />
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => actions.setBackground(null)}
                    disabled={map.background === null}
                >
                    {t('defaultBackground')}
                </Button>
            </div>
        </div>
    );
}
