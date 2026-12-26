'use client';

import {
    type DragEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/media/show';
import { takeWithinLimit } from '@/lib/utils/show/deck-files';

/** Chrome hands over a dragged picture of the page itself as a file too; only a drag from the page fires `dragstart` in it */
function useFilesFromOutside() {
    const own = useRef(false);

    useEffect(() => {
        const start = () => {
            own.current = true;
        };

        const end = () => {
            own.current = false;
        };

        document.addEventListener('dragstart', start, true);
        document.addEventListener('dragend', end, true);
        // no `dragend` comes when the dragged element left the page meanwhile
        document.addEventListener('pointerdown', end, true);

        return () => {
            document.removeEventListener('dragstart', start, true);
            document.removeEventListener('dragend', end, true);
            document.removeEventListener('pointerdown', end, true);
        };
    }, []);

    return useCallback(
        (e: DragEvent) =>
            !own.current &&
            Array.from(e.dataTransfer?.types ?? []).includes('Files'),
        []
    );
}

export function useSlideFileDrop({
    count,
    busy = false,
    addFiles,
    notify,
}: {
    count: number;
    busy?: boolean;
    addFiles(files: File[]): void | Promise<void>;
    notify(message: string): void | Promise<void>;
}) {
    const t = useTranslations('show');

    const [over, setOver] = useState(false);

    const depth = useRef(0);

    const hasFiles = useFilesFromOutside();

    const onDragEnter = useCallback(
        (e: DragEvent) => {
            if (busy || !hasFiles(e)) return;

            depth.current += 1;
            setOver(true);
        },
        [busy, hasFiles]
    );

    const onDragOver = useCallback((e: DragEvent) => {
        if (hasFiles(e)) e.preventDefault();
    }, [hasFiles]);

    const onDragLeave = useCallback((e: DragEvent) => {
        if (!hasFiles(e)) return;

        depth.current = Math.max(depth.current - 1, 0);

        if (depth.current === 0) setOver(false);
    }, [hasFiles]);

    const onDrop = useCallback(
        (e: DragEvent) => {
            if (!hasFiles(e)) return;

            e.preventDefault();
            depth.current = 0;
            setOver(false);

            if (busy) return;

            const picked = Array.from(e.dataTransfer.files).filter((f) =>
                f.type.startsWith('image/')
            );

            const { files, cut } = takeWithinLimit(
                picked,
                count,
                MAX_SLIDES_PER_DECK
            );

            if (cut)
                void notify(
                    t('addSlides.partial', {
                        added: files.length,
                        picked: picked.length,
                        max: MAX_SLIDES_PER_DECK,
                    })
                );

            if (files.length) void addFiles(files);
        },
        [count, busy, addFiles, notify, t, hasFiles]
    );

    return {
        over,
        handlers: { onDragEnter, onDragOver, onDragLeave, onDrop },
    };
}
