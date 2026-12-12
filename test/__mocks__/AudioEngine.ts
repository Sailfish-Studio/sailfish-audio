import AudioContextMock from './AudioContext.ts';
import AudioTargetMock from './AudioTarget.ts';

class AudioEngineMock extends AudioTargetMock {
    audioContext = new AudioContextMock();
    DECAY_WAIT = 0.05;
    DECAY_DURATION = 0.025;

    get currentTime (): number {
        return this.audioContext.currentTime;
    }
}

export default AudioEngineMock;
