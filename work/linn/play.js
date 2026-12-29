(() => {
    const game = document.querySelector('#flash');
    const start = document.querySelector('#play-flash');
    const board = game.querySelector('.chess-board');
    const status = game.querySelector('#game-status');
    const help = game.querySelector('#game-help');
    const moves = game.querySelector('#moves');
    const promotion = game.querySelector('#promote');
    const undo = game.querySelector('#undo');
    const names = { p: 'pawn', r: 'rook', b: 'bishop', n: 'knight', q: 'queen', k: 'king' };
    const squares = Array.from({ length: 64 }, (_, i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8)));
    let worker, state, selected, busy;
    let side = 'w';

    function send(action, args = {}) {
        busy = true;
        undo.disabled = true;
        game.querySelector('fieldset').disabled = true;
        worker.postMessage({ action, ...args });
    }

    function failed() {
        worker?.terminate();
        worker = null;
        state = null;
        busy = false;
        status.textContent = 'Couldn’t load Lily';
        help.textContent = 'Check your connection and start a new game to retry.';
        game.querySelector('fieldset').disabled = false;
        undo.disabled = true;
    }

    function newGame(color) {
        if (busy) return;
        side = color;
        promotion.classList.toggle('dark', side === 'b');
        selected = null;
        state = null;
        status.textContent = 'Loading Lily…';
        help.textContent = 'The model runs on your device.';
        moves.replaceChildren();
        board.replaceChildren();
        for (const square of side === 'w' ? squares : [...squares].reverse()) {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.dataset.square = square;
            tile.tabIndex = square === (side === 'w' ? 'e2' : 'e7') ? 0 : -1;
            if (board.childElementCount % 8 === 0) tile.dataset.rank = square[1];
            if (board.childElementCount >= 56) tile.dataset.file = square[0];
            board.append(tile);
        }
        if (!worker) {
            try {
                worker = new Worker('engine.js');
                worker.onmessage = ({ data }) => data.error ? failed() : update(data);
                worker.onerror = failed;
            } catch {
                failed();
                return;
            }
        }
        send('new');
    }

    function undoLength() {
        // Take back the last human move and the reply, if there was one.
        return state.history.length - (state.turn === side ? 2 : 1);
    }

    function update(data) {
        state = data;
        selected = null;
        const [layout, turn] = data.fen.split(' ');
        state.turn = turn;
        const pieces = layout.replaceAll('/', '').replace(/\d/g, n => ' '.repeat(Number(n)));
        for (const tile of board.children) {
            const square = tile.dataset.square;
            const piece = pieces[squares.indexOf(square)];
            const type = piece.toLowerCase();
            const white = piece !== type;
            const name = piece === ' ' ? 'empty' : (white ? 'White ' : 'Black ') + names[type];
            tile.setAttribute('aria-label', square + ', ' + name);
            tile.setAttribute('aria-pressed', 'false');
            tile.className = piece !== ' ' && !white ? 'dark' : '';
            const last = data.history.at(-1)?.uci;
            tile.classList.toggle('last', last?.slice(0, 2) === square || last?.slice(2, 4) === square);
            tile.classList.toggle('check', data.check && piece === (turn === 'w' ? 'K' : 'k'));
            tile.replaceChildren();
            if (piece !== ' ') {
                const icon = document.createElement('span');
                icon.dataset.piece = type;
                icon.setAttribute('aria-hidden', 'true');
                tile.append(icon);
            }
        }
        moves.replaceChildren();
        data.history.forEach(({ san }, i) => {
            if (i % 2 === 0) {
                const number = document.createElement('span');
                number.textContent = (i / 2 + 1) + '.';
                moves.append(number);
            }
            const move = document.createElement('span');
            move.textContent = san;
            moves.append(move);
        });
        moves.tabIndex = data.history.length ? 0 : -1;
        moves.scrollTop = moves.scrollHeight;
        busy = !data.result && turn !== side;
        game.querySelector('fieldset').disabled = busy;
        undo.disabled = busy || undoLength() < (side === 'b' ? 1 : 0);
        status.textContent = data.result || (busy ? 'Lily is thinking…' : data.check ? 'Check. Your move.' : 'Your move');
        help.textContent = data.result ? 'Start a new game or undo your last move.' :
            'You play ' + (side === 'w' ? 'White' : 'Black') + '. ' +
            (data.history.length ? 'Last move ' + data.history.at(-1).san : 'Select a piece, then a square.');
        if (busy) send('reply');
    }

    function select(square) {
        selected = square;
        for (const tile of board.children) {
            const to = tile.dataset.square;
            const target = square && state.legal.some(move => move.startsWith(square + to));
            tile.classList.toggle('selected', to === square);
            tile.classList.toggle('target', !!target);
            tile.setAttribute('aria-pressed', String(to === square));
        }
    }

    function choose(square) {
        if (busy || !state || state.result) return;
        if (selected) {
            const options = state.legal.filter(move => move.startsWith(selected + square));
            if (options.length > 1) {
                promotion.showModal();
                promotion.onclick = event => {
                    const button = event.target.closest('button');
                    if (!button) return;
                    promotion.close();
                    const move = options.find(m => m[4] === button.value);
                    if (move) send('play', { uci: move });
                };
                return;
            }
            if (options.length) {
                send('play', { uci: options[0] });
                return;
            }
        }
        select(square !== selected && state.legal.some(move => move.startsWith(square)) ? square : null);
    }

    board.onclick = event => {
        const tile = event.target.closest('button');
        if (tile) choose(tile.dataset.square);
    };
    board.onfocusin = event => {
        board.querySelector('[tabindex="0"]').tabIndex = -1;
        event.target.tabIndex = 0;
    };
    board.onkeydown = event => {
        const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
        if (!delta) return;
        event.preventDefault();
        const index = Array.from(board.children).indexOf(event.target);
        if (Math.abs(delta) === 1 && Math.floor(index / 8) !== Math.floor((index + delta) / 8)) return;
        board.children[index + delta]?.focus();
    };

    game.querySelector('#white').onclick = () => newGame('w');
    game.querySelector('#black').onclick = () => newGame('b');
    undo.onclick = () => send('undo', { length: undoLength() });
    game.querySelector('#close-game').onclick = () => game.close();
    start.onclick = () => {
        game.showModal();
        if (!worker) newGame('w');
    };
    start.hidden = false;
})();
