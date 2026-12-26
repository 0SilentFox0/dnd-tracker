import {
    MAX_USER_DICE_IMAGE_BYTES,
    USER_DICE_IMAGE_CONTENT_TYPES,
    USER_DICE_IMAGE_FORMATS,
    USER_DICE_IMAGES_BUCKET,
} from '@/lib/constants/media/dice-style';
import { imageBucketStorage } from '@/lib/supabase/storage/image-bucket-storage';

export const userDiceImages = imageBucketStorage({
    bucket: USER_DICE_IMAGES_BUCKET,
    maxBytes: MAX_USER_DICE_IMAGE_BYTES,
    formats: USER_DICE_IMAGE_FORMATS,
    bucketTypes: USER_DICE_IMAGE_CONTENT_TYPES,
    logTag: 'user-dice-images',
});
