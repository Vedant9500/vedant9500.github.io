// Run with node tools/linn/test.mjs [path/to/LiNN].
// The optional native comparison requires a release build of LiNN's infer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const bytes = readFileSync(new URL('../../work/linn/flash.wasm', import.meta.url));
const { instance: { exports: engine } } = await WebAssembly.instantiate(bytes);
const decoder = new TextDecoder();

function read(ptr) {
    const bytes = new Uint8Array(engine.memory.buffer, ptr);
    return decoder.decode(bytes.subarray(0, bytes.indexOf(0)));
}

function position() {
    const [fen, result, check, legal] = read(engine.position()).split('\n');
    return { fen, result, check, moves: legal.split(' ') };
}

function line(sequence) {
    engine.reset();
    let san;
    for (const move of sequence.split(' ')) {
        const { moves, result } = position();
        assert.equal(result, '');
        assert(moves.includes(move), move);
        san = read(engine.play(moves.indexOf(move)));
    }
    return san;
}

assert.equal(position().moves.length, 20);
assert.equal(position().moves[engine.best_move()], 'd2d4');
assert.equal(line('e2e4 e7e5 g1f3 b8c6 f1e2 g8f6 e1g1'), 'O-O');
assert.match(position().fen, /RNBQ1RK1 b kq/);
assert.equal(line('e2e4 a7a6 e4e5 d7d5 e5d6'), 'exd6');
assert.match(position().fen, /p2P4\/8/);
for (const piece of 'qrbn') {
    assert.match(line('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8' + piece),
        new RegExp('=' + piece.toUpperCase()));
}
assert.equal(line('f2f3 e7e5 g2g4 d8h4'), 'Qh4#');
assert.equal(position().result, 'Checkmate. Black wins.');
line('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');
assert.equal(position().result, 'Draw by threefold repetition.');
console.log('Board and game outcome tests passed.');

if (process.argv[2]) {
    engine.reset();
    for (let i = 0; i < 24; i++) {
        const { fen, moves, result } = position();
        assert.equal(result, '');
        const native = execFileSync('./target/release/infer', ['nets/lily_v4_flash.bin', fen], {
            cwd: process.argv[2], encoding: 'utf8',
            env: { ...process.env, LINN_NO_INT8: '1', LINN_NO_BF16: '1' }
        });
        const index = engine.best_move();
        assert.equal(moves[index], native.match(/best: (\w+)/)[1], fen);
        engine.play(index);
    }
    console.log('Matched the native floating-point policy for 24 plies.');
}
