import AudioNodeMock from './AudioNode.ts';

class AudioContextMock {
    currentTime = 0;

    createGain (): AudioNodeMock {
        return new AudioNodeMock();
    }

    createChannelMerger (): AudioNodeMock {
        return new AudioNodeMock();
    }
}

export default AudioContextMock;
