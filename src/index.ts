/**
 * Scratch Audio is divided into a single AudioEngine, that handles global
 * functionality, and AudioPlayers, belonging to individual sprites and clones.
 */
import AudioEngine from './AudioEngine.ts';

export default AudioEngine;
export type {
    AnalyserNodeLike,
    AudioBufferLike,
    AudioBufferSourceNodeLike,
    AudioContextLike,
    AudioNodeLike,
    AudioNodeTarget,
    AudioParamLike,
    ChannelMergerNodeLike,
    EndedListener,
    GainNodeLike,
    MediaStreamAudioSourceNodeLike,
    MediaStreamLike,
    SoundLike,
    SoundPlayerLike,
    TargetLike
} from './types.ts';
