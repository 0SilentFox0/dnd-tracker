export type CallAvailability = {
    configured: boolean;
    voice: boolean;
    video: boolean;
};

export type CallToken = {
    token: string;
    url: string;
    video: boolean;
    sessionId: string;
};

export type CallStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting';

export type CallDockVariant =
    | 'page'
    | 'battle'
    | 'showConsole'
    | 'showStage'
    | 'none';

export type CallDockMode = 'collapsed' | 'speaker' | 'strip';

export type CallPresence = {
    participants: number;
    speaking: boolean;
    micOn: boolean;
    cameraOn: boolean;
    lastSpeechAt: number;
};

export type CallLeaveReason =
    | 'user'
    | 'sessionEnded'
    | 'alone'
    | 'silence'
    | 'error'
    | 'duplicate';

export type CallCameraFeed = {
    attach(el: HTMLVideoElement): () => void;
    mirrored: boolean;
    isDM: boolean;
};

export type CallCameraFeeds = ReadonlyMap<string, CallCameraFeed>;

export type CallTileAccent = {
    source: 'class' | 'race' | 'dm' | 'none';
    color: string;
};
