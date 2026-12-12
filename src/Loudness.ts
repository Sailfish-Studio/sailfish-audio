import log from './log.ts';
import type {
    AnalyserNodeLike,
    AudioContextLike,
    MediaStreamAudioSourceNodeLike,
    MediaStreamLike
} from './types.ts';

class Loudness {
    /** AudioContext the mic will connect to and provide analysis of. */
    audioContext: AudioContextLike;
    /** Are we connecting to the mic yet? */
    connectingToMic: boolean;
    /** Microphone, for measuring loudness, with a level meter analyzer. */
    mic: MediaStreamAudioSourceNodeLike | null;
    analyser: AnalyserNodeLike | null;
    audioStream: MediaStreamLike | null;
    micDataArray: Float32Array | null;
    _lastValue: number | null;

    constructor (audioContext: AudioContextLike) {
        this.audioContext = audioContext;
        this.connectingToMic = false;
        this.mic = null;
        this.analyser = null;
        this.audioStream = null;
        this.micDataArray = null;
        this._lastValue = null;
    }

    /**
     * Get the current loudness of sound received by the microphone.
     * Sound is measured in RMS and smoothed.
     * Some code adapted from Tone.js: https://github.com/Tonejs/Tone.js
     * @returns loudness scaled 0 to 100
     */
    getLoudness (): number {
        // The microphone has not been set up, so try to connect to it
        if (!this.mic && !this.connectingToMic) {
            this.connectingToMic = true; // prevent multiple connection attempts
            navigator.mediaDevices.getUserMedia({audio: true}).then(stream => {
                this.audioStream = stream;
                this.mic = this.audioContext.createMediaStreamSource(stream);
                const analyser = this.audioContext.createAnalyser();
                this.analyser = analyser;
                this.mic.connect(analyser);
                this.micDataArray = new Float32Array(analyser.fftSize);
            })
                .catch(err => {
                    log.warn(err);
                });
        }

        // If the microphone is set up and active, measure the loudness
        if (this.mic && this.audioStream?.active) {
            this.analyser?.getFloatTimeDomainData(this.micDataArray ?? new Float32Array(0));
            const data = this.micDataArray ?? new Float32Array(0);
            let sum = 0;
            // compute the RMS of the sound
            for (let i = 0; i < data.length; i++) {
                sum += Math.pow(data[i] ?? 0, 2);
            }
            let rms = Math.sqrt(sum / data.length);
            // smooth the value, if it is descending
            if (this._lastValue) {
                rms = Math.max(rms, this._lastValue * 0.6);
            }
            this._lastValue = rms;

            // Scale the measurement so it's more sensitive to quieter sounds
            rms *= 1.63;
            rms = Math.sqrt(rms);
            // Scale it up to 0-100 and round
            rms = Math.round(rms * 100);
            // Prevent it from going above 100
            rms = Math.min(rms, 100);
            return rms;
        }

        // if there is no microphone input, return -1
        return -1;
    }
}

export default Loudness;
