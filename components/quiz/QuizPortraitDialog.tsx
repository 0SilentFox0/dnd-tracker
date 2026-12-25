'use client';

import { type ComponentType, useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2, Upload } from 'lucide-react';

import { HeroPhoto, type HeroPhotoProps } from './HeroPhoto';

import { HudButton } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useImageFile } from '@/lib/hooks/common';
import { isHttpUrl } from '@/lib/utils/common/image-url';

const MAX_SIDE = 1200;

export interface PortraitAction {
    id: string;
    label: string;
    icon: ComponentType<{ 'aria-hidden'?: boolean }>;
    disabled?: boolean;
    onClick: () => void;
}

interface PortraitFieldsProps {
    value: string;
    /** the picture on the hero card: a rolling portrait or the race art while there is no photo */
    photo: HeroPhotoProps;
    onChange: (value: string) => void;
    actions?: PortraitAction[];
}

function PortraitFields({
    value,
    photo,
    onChange,
    actions = [],
}: PortraitFieldsProps) {
    const t = useTranslations('characterQuiz.photo');

    const tc = useTranslations('common');

    const linkId = useId();

    const file = useImageFile({ onChange, maxSide: MAX_SIDE });

    // a link that is not a link yet stays in the field and never replaces the photo
    const [typed, setTyped] = useState('');

    const [seen, setSeen] = useState(value);

    if (value !== seen) {
        setSeen(value);
        setTyped('');
    }

    const invalid = typed !== '';

    const link = invalid ? typed : isHttpUrl(value) ? value : '';

    const onLink = (next: string) => {
        const link = next.trim();

        const valid = link === '' || isHttpUrl(next);

        setTyped(valid ? '' : next);

        // an emptied field removes the link it showed, never an uploaded photo
        if (valid && (link !== '' || isHttpUrl(value))) onChange(link);
    };

    return (
        <div className="quiz-portrait">
            <div className="quiz-portrait-photo">
                <HeroPhoto {...photo} />
            </div>
            <div className="quiz-portrait-actions">
                {actions.map(({ id, label, icon: Icon, ...rest }) => (
                    <HudButton key={id} className="quiz-btn" {...rest}>
                        <Icon aria-hidden />
                        {label}
                    </HudButton>
                ))}
                <Input {...file.input} />
                <HudButton className="quiz-btn" onClick={file.open}>
                    <Upload aria-hidden />
                    {tc('ui.uploadFromComputer')}
                </HudButton>
                <div className="quiz-portrait-link">
                    <Label htmlFor={linkId}>{t('link')}</Label>
                    <Input
                        id={linkId}
                        type="url"
                        value={link}
                        onChange={(e) => onLink(e.target.value)}
                        placeholder="https://"
                        aria-invalid={invalid || undefined}
                    />
                    {invalid && (
                        <p role="alert" className="text-hud-danger">
                            {tc('iconUrl.invalid')}
                        </p>
                    )}
                </div>
                {value && (
                    <HudButton
                        className="quiz-btn"
                        onClick={() => onChange('')}
                    >
                        <Trash2 aria-hidden />
                        {t('remove')}
                    </HudButton>
                )}
            </div>
        </div>
    );
}

export function QuizPortraitDialog({
    open,
    onOpenChange,
    ...fields
}: PortraitFieldsProps & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('characterQuiz');

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t('q.portrait.title')}
            className="quiz-dialog"
            footer={
                <HudButton
                    className="quiz-cta"
                    onClick={() => onOpenChange(false)}
                >
                    {t('extras.done')}
                </HudButton>
            }
        >
            <PortraitFields {...fields} />
        </ResponsiveDialog>
    );
}
