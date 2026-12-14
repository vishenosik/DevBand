/** Legacy hook API; expand mode uses CSS grid transitions in AppToolbarReveal. */
export function useToolbarExpandTransition(_enabled: () => boolean) {
  return {
    onExpandEnter: () => {},
    onExpandAfterEnter: () => {},
    onExpandLeave: () => {},
    onExpandAfterLeave: () => {},
  }
}