import { ChevronLeft } from 'lucide-react';

import { HelpAreaArt } from '@/components/help/HelpAreaArt';
import { HelpLink } from '@/components/help/HelpLink';
import {
    ART_FRAME_CLASS,
    ART_TITLE_CLASS,
} from '@/components/hud/art-card-classes';
import type { HelpArea } from '@/lib/onboarding/types';
import { cn } from '@/lib/utils';

/** Header of the `?area=` view; its articles are listed by HelpBrowser */
export function HelpAreaView({
    area,
    texts,
}: {
    area: HelpArea;
    texts: { title: string; hint: string; back: string };
}) {
    return (
        <header className={cn(ART_FRAME_CLASS, 'flex min-h-36 items-center')}>
            <HelpAreaArt
                area={area}
                sizes="(min-width: 640px) 320px, 46vw"
                className="w-[46%] sm:w-80"
            />
            <div className="ml-[38%] min-w-0 space-y-1 py-4 pr-4 sm:ml-64">
                <HelpLink
                    href="/help"
                    className="ds-interactive flex w-fit items-center gap-1 rounded-lg text-sm text-hud-accent-fg hover:underline"
                >
                    <ChevronLeft aria-hidden className="size-4" />
                    {texts.back}
                </HelpLink>
                <h1 className={cn(ART_TITLE_CLASS, 'text-3xl leading-tight')}>
                    {texts.title}
                </h1>
                <p className="text-base text-hud-muted">{texts.hint}</p>
            </div>
        </header>
    );
}
