import Effect from './Effect.ts';
import type {EffectEngineLike, ChannelMergerNodeLike, GainNodeLike, AudioPlayerLike} from '../types.ts';

/**
 * A pan effect, which moves the sound to the left or right between the
 * speakers. Effect value of -100 puts the audio entirely on the left channel,
 * 0 centers it, 100 puts it on the right.
 */
class PanEffect extends Effect {
    leftGain: GainNodeLike | null = null;
    rightGain: GainNodeLike | null = null;
    channelMerger: ChannelMergerNodeLike | null = null;

    constructor (audioEngine: EffectEngineLike, audioPlayer: AudioPlayerLike | null, lastEffect: Effect | null) {
        super(audioEngine, audioPlayer, lastEffect);

        this.leftGain = null;
        this.rightGain = null;
        this.channelMerger = null;
    }

    override get name (): string {
        return 'pan';
    }

    override initialize (): void {
        const audioContext = this.audioEngine.audioContext;

        this.inputNode = audioContext.createGain();
        this.leftGain = audioContext.createGain();
        this.rightGain = audioContext.createGain();
        this.channelMerger = audioContext.createChannelMerger(2);
        this.outputNode = this.channelMerger;

        this.inputNode.connect(this.leftGain);
        this.inputNode.connect(this.rightGain);
        this.leftGain.connect(this.channelMerger, 0, 0);
        this.rightGain.connect(this.channelMerger, 0, 1);

        this.initialized = true;
    }

    /** Set the effect value. */
    override _set (value: number): void {
        this.value = value;

        // Map the scratch effect value (-100 to 100) to (0 to 1)
        const p = (value + 100) / 200;

        // Use trig functions for equal-loudness panning
        // See e.g. https://docs.cycling74.com/max7/tutorials/13_panningchapter01
        const leftVal = Math.cos(p * Math.PI / 2);
        const rightVal = Math.sin(p * Math.PI / 2);

        const {currentTime, DECAY_WAIT, DECAY_DURATION} = this.audioEngine;
        this.leftGain!.gain.setTargetAtTime(leftVal, currentTime + DECAY_WAIT, DECAY_DURATION);
        this.rightGain!.gain.setTargetAtTime(rightVal, currentTime + DECAY_WAIT, DECAY_DURATION);
    }

    override dispose (): void {
        if (!this.initialized) {
            return;
        }

        this.inputNode!.disconnect();
        this.leftGain!.disconnect();
        this.rightGain!.disconnect();
        this.channelMerger!.disconnect();

        this.inputNode = null;
        this.leftGain = null;
        this.rightGain = null;
        this.channelMerger = null;
        this.outputNode = null;
        this.target = null;

        this.initialized = false;
    }
}

export default PanEffect;
