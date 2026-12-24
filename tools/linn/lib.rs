// Browser bindings for the original LiNN board and searchless policy.
#![allow(dead_code, unused_variables, unused_mut, unreachable_code)]
mod board;
mod net;
mod pawn_net;
mod prep_v2;

use board::{GameOutcome, HistoryBoard};
use cozy_chess::util::{display_san_move, display_uci_move};
use pawn_net::PawnNet;
use std::cell::RefCell;
use std::ffi::CString;

thread_local! {
    static GAME: RefCell<HistoryBoard> = RefCell::new(HistoryBoard::startpos());
    static MODEL: PawnNet = PawnNet::load("flash.bin").unwrap();
    static OUTPUT: RefCell<CString> = RefCell::new(CString::default());
}

// The worker copies this ASCII string before calling another export.
fn output(value: String) -> *const u8 {
    OUTPUT.with_borrow_mut(|out| {
        *out = CString::new(value).unwrap();
        out.as_bytes().as_ptr()
    })
}

#[no_mangle]
pub fn reset() {
    GAME.set(HistoryBoard::startpos());
}

#[no_mangle]
pub fn position() -> *const u8 {
    GAME.with_borrow(|game| {
        let board = game.board();
        let result = match game.outcome() {
            GameOutcome::WhiteWins => "Checkmate. White wins.",
            GameOutcome::BlackWins => "Checkmate. Black wins.",
            GameOutcome::Draw("stalemate") => "Draw by stalemate.",
            GameOutcome::Draw("threefold") => "Draw by threefold repetition.",
            GameOutcome::Draw("fifty-move") => "Draw by the fifty-move rule.",
            GameOutcome::Draw(_) => "Draw by insufficient material.",
            GameOutcome::Ongoing => "",
        };
        let moves = game.legal_moves().into_iter()
            .map(|mv| display_uci_move(board, mv).to_string())
            .collect::<Vec<_>>().join(" ");
        output(format!("{board}\n{result}\n{}\n{moves}", !board.checkers().is_empty()))
    })
}

#[no_mangle]
pub fn play(index: usize) -> *const u8 {
    GAME.with_borrow_mut(|game| {
        let mv = game.legal_moves()[index];
        let san = display_san_move(game.board(), mv).to_string();
        game.play(mv);
        output(san)
    })
}

#[no_mangle]
pub fn best_move() -> usize {
    GAME.with_borrow(|game| MODEL.with(|net| {
        let (logits, _) = net.eval_legal(game.board(), &game.legal_moves());
        logits.iter().enumerate()
            .max_by(|a, b| a.1.total_cmp(b.1)).unwrap().0
    }))
}
