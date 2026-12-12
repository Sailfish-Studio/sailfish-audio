import Effect from './Effect.ts';
import type {GainNodeLike} from '../types.ts';

/**
 * Affect the volume of an effect chain.
 */
class VolumeEffect extends Effect {
    /** Default value to set the Effect to when constructed and when clear'ed. */
    override get DEFAULT_VALUE (): number {
        return 100;
    }

    override get name (): string {
        return 'volume';
    }

    override initialize (): void {
        this.inputNode = this.audioEngine.audioContext.createGain();
        this.outputNode = this.inputNode;

        this.initialized = true;
    }

    /**
     * Set the effects value.
     * @private
     * @param value - new value to set effect to
     */
    override _set (value: number): void {
        this.value = value;

        const outputNode = this.outputNode as GainNodeLike | null;
        if (outputNode === null) return;
        const {currentTime, DECAY_DURATION} = this.audioEngine;
        outputNode.gain.linearRampToValueAtTime(value / 100, currentTime + DECAY_DURATION);
    }

    override dispose (): void {
        if (!this.initialized) {
            return;
        }

        this.outputNode!.disconnect();

        this.inputNode = null;
        this.outputNode = null;
        this.target = null;

        this.initialized = false;
    }
}

export default VolumeEffect;
