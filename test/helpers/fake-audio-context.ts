/**
 * A tiny, dependency-free stand-in for the Web Audio API.
 *
 * It implements exactly the structural subset declared in `src/types.ts` and
 * adds virtual-time processing so gradual parameter changes and scheduled
 * source stops can be exercised deterministically in tests.
 */
import type {
    AnalyserNodeLike,
    AudioBufferLike,
    AudioBufferSourceNodeLike,
    AudioContextLike,
    AudioNodeLike,
    AudioParamLike,
    ChannelMergerNodeLike,
    GainNodeLike,
    MediaStreamAudioSourceNodeLike,
    MediaStreamLike
} from '../../src/types.ts';

type Automation = {
    kind: 'set' | 'linear' | 'target';
    value: number;
    startTime: number;
    endTime: number;
    startValue: number;
};

export class FakeAudioParam implements AudioParamLike {
    value: number;
    private automation: Automation[] = [];

    constructor (value = 1) {
        this.value = value;
    }

    setValueAtTime (value: number, startTime: number): void {
        this.automation.push({kind: 'set', value, startTime, endTime: startTime, startValue: this.value});
    }

    linearRampToValueAtTime (value: number, endTime: number): void {
        this.automation.push({kind: 'linear', value, startTime: -1, endTime, startValue: this.value});
    }

    setTargetAtTime (value: number, startTime: number, timeConstant: number): void {
        this.automation.push({
            kind: 'target',
            value,
            startTime,
            endTime: startTime + timeConstant,
            startValue: this.value
        });
    }

    /** Apply every scheduled change up to and including `time`. */
    processTo (time: number): void {
        const remaining: Automation[] = [];
        for (const change of this.automation) {
            if (change.endTime <= time) {
                this.value = change.value;
                continue;
            }
            if (change.kind === 'linear' && change.startValue !== this.value) {
                // Nothing to interpolate from; keep the current value.
            }
            if (change.kind === 'linear' && time > change.endTime - 1e9) {
                const span = change.endTime - change.startTime;
                if (span > 0 && change.startTime >= 0) {
                    const progress = Math.min(1, Math.max(0, (time - change.startTime) / span));
                    this.value = change.startValue + (change.value - change.startValue) * progress;
                }
            }
            remaining.push(change);
        }
        this.automation = remaining;
    }
}

export class FakeAudioNode implements AudioNodeLike {
    readonly name: string;
    readonly inputs: FakeAudioNode[] = [];
    connectedTo: FakeAudioNode | null = null;
    state: 'PLAYING' | 'FINISHED' = 'PLAYING';

    constructor (name: string) {
        this.name = name;
    }

    connect (destination: AudioNodeLike, _output?: number, _input?: number): FakeAudioNode {
        this.connectedTo = destination as FakeAudioNode;
        this.connectedTo.inputs.push(this);
        return this.connectedTo;
    }

    disconnect (): void {
        const destination = this.connectedTo;
        if (destination) {
            const index = destination.inputs.indexOf(this);
            if (index >= 0) destination.inputs.splice(index, 1);
        }
        this.connectedTo = null;
    }
}

export class FakeGainNode extends FakeAudioNode implements GainNodeLike {
    readonly gain: FakeAudioParam;

    constructor () {
        super('GainNode');
        this.gain = new FakeAudioParam(1);
    }
}

export class FakeChannelMergerNode extends FakeAudioNode implements ChannelMergerNodeLike {
    constructor () {
        super('ChannelMergerNode');
    }
}

export class FakeAnalyserNode extends FakeAudioNode implements AnalyserNodeLike {
    fftSize = 2048;

    constructor () {
        super('AnalyserNode');
    }

    getFloatTimeDomainData (_array: Float32Array): void {}
}

export class FakeMediaStreamAudioSourceNode extends FakeAudioNode implements MediaStreamAudioSourceNodeLike {
    constructor () {
        super('MediaStreamAudioSourceNode');
    }
}

type EndedListener = (event: Event) => void;

export class FakeAudioBuffer implements AudioBufferLike {
    readonly length: number;
    readonly numberOfChannels: number;
    readonly sampleRate: number;
    private readonly channels: Float32Array[];

    constructor (numberOfChannels: number, length: number, sampleRate: number) {
        this.numberOfChannels = numberOfChannels;
        this.length = length;
        this.sampleRate = sampleRate;
        this.channels = Array.from({length: numberOfChannels}, () => new Float32Array(length));
    }

    getChannelData (channel: number): Float32Array {
        return this.channels[channel] ?? new Float32Array(0);
    }
}

export class FakeAudioBufferSourceNode extends FakeAudioNode implements AudioBufferSourceNodeLike {
    buffer: AudioBufferLike | null = null;
    readonly playbackRate = new FakeAudioParam(1);
    private readonly listeners = new Set<EndedListener>();
    private stopAt: number | null = null;

    constructor () {
        super('AudioBufferSourceNode');
    }

    start (_when?: number): void {
        this.state = 'PLAYING';
    }

    stop (when?: number): void {
        if (when === undefined) {
            // Immediate stop: no further processing needed.
            this.state = 'FINISHED';
            return;
        }
        this.stopAt = when;
    }

    addEventListener (type: 'ended', listener: EndedListener): void {
        if (type === 'ended') this.listeners.add(listener);
    }

    removeEventListener (type: 'ended', listener: EndedListener): void {
        if (type === 'ended') this.listeners.delete(listener);
    }

    /** Called by the context's virtual clock. */
    processTo (time: number): void {
        if (this.stopAt !== null && this.stopAt <= time && this.state !== 'FINISHED') {
            this.state = 'FINISHED';
            this.stopAt = null;
            for (const listener of this.listeners) {
                listener({type: 'ended'} as Event);
            }
        }
        this.playbackRate.processTo(time);
    }
}

export class FakeAudioContext implements AudioContextLike {
    readonly sampleRate: number;
    readonly destination = new FakeAudioNode('AudioDestinationNode');
    private time = 0;
    private nodes: FakeAudioNode[] = [];
    private sources: FakeAudioBufferSourceNode[] = [];

    constructor (sampleRate = 44100) {
        this.sampleRate = sampleRate;
    }

    get currentTime (): number {
        return this.time;
    }

    createGain (): FakeGainNode {
        return this.track(new FakeGainNode());
    }

    createBufferSource (): FakeAudioBufferSourceNode {
        const source = this.track(new FakeAudioBufferSourceNode());
        this.sources.push(source);
        return source;
    }

    createBuffer (numberOfChannels: number, length: number, sampleRate: number): FakeAudioBuffer {
        return new FakeAudioBuffer(numberOfChannels, length, sampleRate);
    }

    createChannelMerger (_numberOfInputs?: number): FakeChannelMergerNode {
        return this.track(new FakeChannelMergerNode());
    }

    createAnalyser (): FakeAnalyserNode {
        return this.track(new FakeAnalyserNode());
    }

    createMediaStreamSource (_stream: MediaStreamLike): FakeMediaStreamAudioSourceNode {
        return this.track(new FakeMediaStreamAudioSourceNode());
    }

    /** Set to true to make decoding reject, like a real decode failure. */
    failDecoding = false;

    decodeAudioData (
        _audioData: ArrayBuffer,
        successCallback?: (decoded: AudioBufferLike) => void,
        errorCallback?: (error: Error) => void
    ): Promise<AudioBufferLike> {
        if (this.failDecoding) {
            const error = new Error('decode failed');
            if (errorCallback) {
                // Callback-style callers get the failure through the callback;
                // resolving the returned promise avoids an unhandled rejection.
                errorCallback(error);
                return Promise.resolve(new FakeAudioBuffer(0, 0, this.sampleRate));
            }
            return Promise.reject(error);
        }
        const buffer = new FakeAudioBuffer(2, 8820, this.sampleRate);
        successCallback?.(buffer);
        return Promise.resolve(buffer);
    }

    /** Every gain node created so far, in creation order (the engine input is first). */
    get gainNodes (): FakeGainNode[] {
        return this.nodes.filter((node): node is FakeGainNode => node instanceof FakeGainNode);
    }

    /** Advance the virtual clock, firing scheduled stops and ramps. */
    processTo (time: number): void {
        this.time = time;
        for (const source of this.sources) {
            source.processTo(time);
        }
        for (const node of this.nodes) {
            if (node instanceof FakeGainNode) node.gain.processTo(time);
        }
    }

    private track<T extends FakeAudioNode> (node: T): T {
        this.nodes.push(node);
        return node;
    }
}
