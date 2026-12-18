// Undo/redo history: two stacks.
//
// Why stacks: undo must reverse the MOST RECENT change first (last in, first
// out), which is exactly what a stack's push/pop gives, in O(1).
//
//   do a change   → push it on the undo stack, empty the redo stack
//   undo          → pop from undo, push the same change on redo
//   redo          → pop from redo, push it back on undo
//
// Why a new change empties redo: after undoing A and then doing B, "redo A"
// would re-apply A on top of B, a history that never happened.
//
// The history is capped (50 steps) and kept for this visit only (not saved).

export const HISTORY_LIMIT = 50;

export class History {
  #undoStack = [];
  #redoStack = [];
  #limit;

  constructor(limit = HISTORY_LIMIT) {
    this.#limit = limit;
  }

  record(change) {
    this.#undoStack.push(change);
    // Drop the oldest step when over the cap. shift() is O(n), but n ≤ 50;
    // a circular buffer would make it O(1) if the cap were large.
    if (this.#undoStack.length > this.#limit) {
      this.#undoStack.shift();
    }
    this.#redoStack.length = 0;
  }

  // Moves the latest change to the redo stack and returns it (or null).
  takeUndo() {
    const change = this.#undoStack.pop();
    if (!change) return null;
    this.#redoStack.push(change);
    return change;
  }

  // Moves the latest undone change back to the undo stack and returns it (or null).
  takeRedo() {
    const change = this.#redoStack.pop();
    if (!change) return null;
    this.#undoStack.push(change);
    return change;
  }

  // What Undo / Redo would act on next, without changing anything.
  peekUndo() {
    return this.#undoStack[this.#undoStack.length - 1] || null;
  }

  peekRedo() {
    return this.#redoStack[this.#redoStack.length - 1] || null;
  }

  get canUndo() {
    return this.#undoStack.length > 0;
  }

  get canRedo() {
    return this.#redoStack.length > 0;
  }

  get size() {
    return { undo: this.#undoStack.length, redo: this.#redoStack.length };
  }

  clear() {
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
  }
}
