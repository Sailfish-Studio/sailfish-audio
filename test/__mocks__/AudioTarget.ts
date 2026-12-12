import AudioNodeMock from './AudioNode.ts';

class AudioTargetMock {
    inputNode = new AudioNodeMock();

    connect (target: {getInputNode(): AudioNodeMock}): void {
        this.inputNode.connect(target.getInputNode());
    }

    getInputNode (): AudioNodeMock {
        return this.inputNode;
    }

    getSoundPlayers (): [] {
        return [];
    }
}

export default AudioTargetMock;
