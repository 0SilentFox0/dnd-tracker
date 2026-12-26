'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ImageOff } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { EmptyState, ErrorState } from '@/components/common/states';
import { HudButton } from '@/components/hud';
import { HudTabs } from '@/components/hud/form';
import { FileButton } from '@/components/ui/file-button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { SLIDE_FILE_ACCEPT } from '@/lib/constants/media/show';
import { useShowMediaSearch } from '@/lib/hooks/show';
import type { ShowMediaOption } from '@/types/media/show-layers';

type TabId = 'upload' | 'campaign';

export interface OverlayPickerDialogProps {
    campaignId: string;
    open: boolean;
    onOpenChange(open: boolean): void;
    onPick: {
        upload(file: File): Promise<void>;
        content(option: ShowMediaOption): void;
    };
}

const THUMB = 64;

function CampaignTab({
    campaignId,
    onPick,
}: Pick<OverlayPickerDialogProps, 'campaignId'> & {
    onPick: OverlayPickerDialogProps['onPick']['content'];
}) {
    const te = useTranslations('showEditor');

    const [q, setQ] = useState('');

    const { options, loading, loadError, reload } = useShowMediaSearch(
        campaignId,
        q,
        true
    );

    return (
        <div className="flex flex-col gap-3">
            <SearchInput
                value={q}
                onChange={setQ}
                label={te('overlay.searchLabel')}
            />
            {loadError ? (
                <ErrorState error={loadError} onRetry={reload} />
            ) : options.length === 0 && !loading ? (
                <EmptyState icon={ImageOff} title={te('overlay.empty')} />
            ) : (
                <ul className="grid grid-cols-3 gap-2">
                    {options.map((o) => (
                        <li key={`${o.type}:${o.id}`}>
                            <HudButton
                                onClick={() => onPick(o)}
                                className="hud-tile flex w-full flex-col items-center gap-1 rounded-lg p-2 text-xs"
                            >
                                <OptimizedImage
                                    src={o.imageUrl}
                                    alt=""
                                    width={THUMB}
                                    height={THUMB}
                                    className="size-16 rounded-lg object-cover"
                                />
                                <span className="w-full truncate">
                                    {o.label}
                                </span>
                            </HudButton>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export function OverlayPickerDialog({
    campaignId,
    open,
    onOpenChange,
    onPick,
}: OverlayPickerDialogProps) {
    const te = useTranslations('showEditor');

    const [tab, setTab] = useState<TabId>('upload');

    const [busy, setBusy] = useState(false);

    const upload = async (file: File) => {
        setBusy(true);

        try {
            await onPick.upload(file);
        } finally {
            setBusy(false);
        }
    };

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={onOpenChange}
            title={te('overlay.title')}
        >
            <HudTabs
                value={tab}
                onValueChange={setTab}
                tabs={[
                    {
                        id: 'upload',
                        label: te('overlay.tabUpload'),
                        content: (
                            <div className="flex flex-col items-start gap-3">
                                <p className="text-sm text-hud-muted">
                                    {te('overlay.uploadHint')}
                                </p>
                                <FileButton
                                    accept={SLIDE_FILE_ACCEPT}
                                    inputLabel={te('overlay.upload')}
                                    disabled={busy}
                                    onFile={(file) => void upload(file)}
                                >
                                    {te('overlay.upload')}
                                </FileButton>
                            </div>
                        ),
                    },
                    {
                        id: 'campaign',
                        label: te('overlay.tabCampaign'),
                        content: (
                            <CampaignTab
                                campaignId={campaignId}
                                onPick={onPick.content}
                            />
                        ),
                    },
                ]}
            />
        </ResponsiveDialog>
    );
}
