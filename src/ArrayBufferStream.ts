/**
 * ArrayBufferStream wraps the built-in javascript ArrayBuffer, adding the
 * ability to access data in it like a stream, tracking its position.
 *
 * You can request to read a value from the front of the array, and it will
 * keep track of the position within the byte array, so that successive reads
 * are consecutive. The available types to read include:
 * Uint8, Uint8String, Int16, Uint16, Int32, Uint32
 */
class ArrayBufferStream {
    /** Raw data buffer for stream to read. */
    arrayBuffer: ArrayBuffer;
    /** Start position in arrayBuffer. Reads are relative to it. */
    start: number;
    /** End position in arrayBuffer. Length is relative to start and end. */
    end: number;
    /** Cached Uint8Array view of the arrayBuffer, used for byte/string reads. */
    _uint8View: Uint8Array;
    /** Raw position in the arrayBuffer relative to the beginning. */
    _position: number;

    /**
     * @param arrayBuffer - array to use as a stream
     * @param start - the start position in the raw buffer. position
     *     will be relative to the start value.
     * @param end - the end position in the raw buffer. length and
     *     bytes available will be relative to the end value.
     * @param options - passing the parent stream reuses its internal objects
     */
    constructor (
        arrayBuffer: ArrayBuffer,
        start = 0,
        end = arrayBuffer.byteLength,
        {
            _uint8View = new Uint8Array(arrayBuffer)
        }: {_uint8View?: Uint8Array} = {}
    ) {
        this.arrayBuffer = arrayBuffer;
        this.start = start;
        this.end = end;
        this._uint8View = _uint8View;
        this._position = start;
    }

    /**
     * Return a new ArrayBufferStream that is a slice of the existing one.
     * @param length - the number of bytes to extract
     */
    extract (length: number): ArrayBufferStream {
        return new ArrayBufferStream(this.arrayBuffer, this._position, this._position + length, this);
    }

    /** @returns the length of the stream in bytes */
    getLength (): number {
        return this.end - this.start;
    }

    /** @returns the number of bytes available after the current position */
    getBytesAvailable (): number {
        return this.end - this._position;
    }

    /** Position relative to the start value of this stream. */
    get position (): number {
        return this._position - this.start;
    }

    /** Set the position to read from in the arrayBuffer. */
    set position (value: number) {
        this._position = value + this.start;
    }

    /** @returns the next unsigned 8 bit integer in the stream */
    readUint8 (): number {
        const val = this._uint8View[this._position] ?? 0;
        this._position += 1;
        return val;
    }

    /**
     * Read a sequence of bytes of the given length and convert to a string.
     * @param length - the number of bytes to convert
     */
    readUint8String (length: number): string {
        const arr = this._uint8View;
        let str = '';
        const end = this._position + length;
        for (let i = this._position; i < end; i++) {
            str += String.fromCharCode(arr[i] ?? 0);
        }
        this._position += length;
        return str;
    }

    /** @returns the next 16 bit integer in the stream */
    readInt16 (): number {
        const val = new Int16Array(this.arrayBuffer, this._position, 1)[0] ?? 0;
        this._position += 2; // one 16 bit int is 2 bytes
        return val;
    }

    /** @returns the next unsigned 16 bit integer in the stream */
    readUint16 (): number {
        const val = new Uint16Array(this.arrayBuffer, this._position, 1)[0] ?? 0;
        this._position += 2; // one 16 bit int is 2 bytes
        return val;
    }

    /** @returns the next 32 bit integer in the stream */
    readInt32 (): number {
        let val: number;
        if (this._position % 4 === 0) {
            val = new Int32Array(this.arrayBuffer, this._position, 1)[0] ?? 0;
        } else {
            // Cannot read Int32 directly out because offset is not multiple of 4
            // Need to slice out the values first
            val = new Int32Array(
                this.arrayBuffer.slice(this._position, this._position + 4)
            )[0] ?? 0;
        }
        this._position += 4; // one 32 bit int is 4 bytes
        return val;
    }

    /** @returns the next unsigned 32 bit integer in the stream */
    readUint32 (): number {
        const val = new Uint32Array(this.arrayBuffer, this._position, 1)[0] ?? 0;
        this._position += 4; // one 32 bit int is 4 bytes
        return val;
    }
}

export default ArrayBufferStream;
