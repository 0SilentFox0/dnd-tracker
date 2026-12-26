import type { RoomOptions } from 'livekit-client';

import { CALL_VIDEO } from '@/lib/constants/media/call';

export const CALL_ROOM_OPTIONS: RoomOptions = {
    adaptiveStream: true,
    dynacast: true,
    videoCaptureDefaults: {
        resolution: {
            width: CALL_VIDEO.width,
            height: CALL_VIDEO.height,
            frameRate: CALL_VIDEO.fps,
        },
    },
    publishDefaults: {
        simulcast: false,
        videoCodec: 'vp8',
        videoEncoding: {
            maxBitrate: CALL_VIDEO.maxBitrate,
            maxFramerate: CALL_VIDEO.fps,
        },
    },
};
