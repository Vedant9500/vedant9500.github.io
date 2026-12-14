// The WebAssembly module includes the published Flash weights. Only load it
// when someone opens the game, and keep inference off the UI thread.
let engine;
let history = [];
const decoder = new TextDecoder();

function read(ptr) {
    const bytes = new Uint8Array(engine.memory.buffer, ptr);
    return decoder.decode(bytes.subarray(0, bytes.indexOf(0)));
}

function position() {
    const [fen, result, check, legal] = read(engine.position()).split('\n');
    return { fen, result, check: check === 'true', legal: result ? [] : legal.split(' ') };
}

function play(index, state) {
    const uci = state.legal[index];
    if (!uci) throw new Error('Invalid move');
    history.push({ uci, san: read(engine.play(index)) });
}

onmessage = async ({ data }) => {
    try {
        if (!engine) {
            const response = await fetch('flash.wasm');
            if (!response.ok) throw new Error('Cannot load Flash');
            const { instance } = await WebAssembly.instantiate(await response.arrayBuffer());
            engine = instance.exports;
        }
        if (data.action === 'new') {
            engine.reset();
            history = [];
        } else if (data.action === 'undo') {
            // Replaying restores castling, en passant and repetition counts.
            const keep = history.slice(0, data.length);
            engine.reset();
            history = [];
            for (const move of keep) {
                const state = position();
                play(state.legal.indexOf(move.uci), state);
            }
        } else {
            const state = position();
            const index = data.action === 'reply' ? engine.best_move() : state.legal.indexOf(data.uci);
            play(index, state);
        }
        postMessage({ ...position(), history });
    } catch (error) {
        console.error(error);
        postMessage({ error: true });
    }
};
