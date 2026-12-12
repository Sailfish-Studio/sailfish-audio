class AudioParamMock {
    value = 1;

    setTargetAtTime (value: number): void {
        this.value = value;
    }

    setValueAtTime (value: number): void {
        this.value = value;
    }

    linearRampToValueAtTime (value: number): void {
        this.value = value;
    }
}

export default AudioParamMock;
