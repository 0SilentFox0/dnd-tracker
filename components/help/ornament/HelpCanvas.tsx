import type { ReactNode } from 'react';
import Image from 'next/image';

import './help.css';
import { HELP_AREA_LOOK } from '@/lib/constants/platform/help-areas';
import type { HelpArea } from '@/lib/onboarding/types';

const SIZES = '(min-width: 1440px) 84rem, 100vw';

/** The article page: one surface with the area's art fading down and a landscape fading up */
export function HelpCanvas({
    area,
    children,
}: {
    area: HelpArea;
    children: ReactNode;
}) {
    return (
        <article className="help-canvas">
            {HELP_AREA_LOOK[area].art && (
                <div aria-hidden className="help-art help-art-top">
                    <Image
                        src={`/help-art/${area}.webp`}
                        alt=""
                        fill
                        loading="eager"
                        sizes={SIZES}
                    />
                </div>
            )}
            <div aria-hidden className="help-art help-art-bottom">
                <Image src="/bg/citadel-1672.webp" alt="" fill sizes={SIZES} />
            </div>
            <div className="@container px-4 pt-6 pb-6 sm:px-10 sm:pt-9 sm:pb-10">
                {children}
            </div>
        </article>
    );
}
