import { HeroIcon } from './QuizIcons';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { isImageSrc } from '@/lib/utils/common/image-url';

const PORTRAIT = { width: 512, height: 640 };

// a roll flips through many portraits, so it asks for the smallest variants
const ROLLING_PORTRAIT = { width: 64, height: 85 };

export interface HeroPhotoProps {
    src?: string;
    rolling?: boolean;
}

export function HeroPhoto({ src, rolling = false }: HeroPhotoProps) {
    return src && isImageSrc(src) ? (
        <OptimizedImage
            src={src}
            alt=""
            {...(rolling ? ROLLING_PORTRAIT : PORTRAIT)}
        />
    ) : (
        <HeroIcon className="quiz-preview-blank" />
    );
}
