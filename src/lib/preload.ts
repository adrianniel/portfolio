/*
 * Getting the pinboard ready before it is opened, so it does not sit empty
 * while its code and messages load: its code is fetched once the page is
 * idle, and its messages as soon as someone points at a Pinboard link.
 */

type BoardModule = typeof import('../components/Board')
let board: Promise<BoardModule> | null = null
let ready: BoardModule['default'] | null = null

/** The pinboard's code (shared with React.lazy, so it is only fetched once). */
export const loadBoard = () =>
  (board ??= import('../components/Board').then((m) => {
    ready = m.default
    return m
  }))

/** The board component once its code is in: render it directly, with no loading flash. */
export const loadedBoard = () => ready

/** Called when a link to the pinboard is pointed at, focused or touched. */
export function warmBoard() {
  void loadBoard()
  void import('./board').then((m) => m.prefetchNotes())
}
