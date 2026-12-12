import AudioParamMock from './AudioParam.ts';

export interface AudioNodeTestResult {
    test: string;
    message: string;
    depth: number;
}

class AudioNodeMock {
    gain = new AudioParamMock();
    connected: AudioNodeMock | null = null;
    connectedFrom: AudioNodeMock[] = [];
    _testResult: (AudioNodeTestResult | null)[] = [];

    connect (node: AudioNodeMock): void {
        this.connected = node;
        node.connectedFrom.push(this);
    }

    disconnect (): void {
        if (this.connected !== null) {
            this.connected.connectedFrom = this.connected.connectedFrom.filter(
                connection => connection !== this
            );
        }
        this.connected = null;
    }

    _test (test: string, message: string, depth = 0): void {
        if (this.connected === null) {
            this._testResult.push({test, message, depth});
        } else {
            this.connected._test(test, message, depth + 1);
            this._testResult.push(null);
        }
    }

    _result (): AudioNodeTestResult | null | undefined {
        return this._testResult.pop();
    }
}

export default AudioNodeMock;
