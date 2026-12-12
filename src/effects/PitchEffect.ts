import Effect from './Effect.ts';
import type {AudioNodeLike, SoundPlayerLike} from '../types.ts';

/**
 * A pitch change effect, which changes the playback rate of the sound in order
 * to change its pitch: reducing the playback rate lowers the pitch, increasing
 * the rate raises the pitch. The duration of the sound is also changed.
 *
 * Changing the value of the pitch effect by 10 causes a change in pitch by 1
 * semitone (i.e. a musical half-step, such as the difference between C and C#)
 * Changing the pitch effect by 120 changes the pitch by one octave (12
 * semitones)
 *
 * The value of this effect is not clamped (i.e. it is typically between -120
 * and 120, but can be set much higher or much lower, with weird and fun
 * results). We should consider what extreme values to use for clamping it.
 *
 * Note that this effect functions differently from the other audio effects. It
 * is not part of a chain of audio nodes. Instead, it provides a way to set the
 * playback on one SoundPlayer or a group of them.
 */
class PitchEffect extends Effect {
    /** The playback rate ratio. */
    ratio = 1;

    override get name (): string {
        return 'pitch';
    }

    override get _isPatch (): boolean {
        return false;
    }

    override getInputNode (): AudioNodeLike {
        return this.target!.getInputNode();
    }

    override initialize (): void {
        this.initialized = true;
    }

    /** Set the effect value. */
    override _set (value: number): void {
        this.value = value;
        this.ratio = this.getRatio(this.value);
        this.updatePlayers(this.audioPlayer?.getSoundPlayers?.() ?? []);
    }

    /** Update the effect for changes in the audioPlayer. */
    override update (): void {
        this.updatePlayers(this.audioPlayer?.getSoundPlayers?.() ?? []);
    }

    /**
     * Compute the playback ratio for an effect value.
     * The playback ratio is scaled so that a change of 10 in the effect value
     * gives a change of 1 semitone in the ratio.
     * @param val - an effect value
     * @returns a playback ratio
     */
    getRatio (val: number): number {
        const interval = val / 10;
        // Convert the musical interval in semitones to a frequency ratio
        return Math.pow(2, (interval / 12));
    }

    /**
     * Update a sound player's playback rate using the current ratio.
     * @param player - a SoundPlayer object
     */
    updatePlayer (player: SoundPlayerLike): void {
        player.setPlaybackRate(this.ratio);
    }

    /**
     * Update the managed sound players' playback rates.
     * @param players - the SoundPlayer objects to update
     */
    updatePlayers (players: SoundPlayerLike[] | Record<string, SoundPlayerLike> | null): void {
        if (!players) return;

        for (const id in players) {
            const player = (players as Record<string, SoundPlayerLike>)[id];
            if (player) this.updatePlayer(player);
        }
    }
}

export default PitchEffect;
