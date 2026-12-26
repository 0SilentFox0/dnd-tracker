'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, FileAudio, Plus, Youtube } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HiddenFileInput } from '@/components/ui/file-button';
import { TRACK_FILE_ACCEPT } from '@/lib/constants/media/music';

export function AddTrackMenu({
    onFile,
    onYoutube,
    disabled,
    pending,
}: {
    onFile(file: File): void;
    onYoutube(): void;
    disabled: boolean;
    pending: boolean;
}) {
    const t = useTranslations('music');

    const input = useRef<HTMLInputElement>(null);

    return (
        <>
            <HiddenFileInput
                ref={input}
                accept={TRACK_FILE_ACCEPT}
                inputLabel={t('upload.fileLabel')}
                onFile={onFile}
            />
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button disabled={disabled || pending}>
                        <Plus />
                        {pending ? t('upload.pending') : t('page.add')}
                        <ChevronDown />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => input.current?.click()}>
                        <FileAudio />
                        {t('page.addFile')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={onYoutube}>
                        <Youtube />
                        {t('page.addYoutube')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    );
}
