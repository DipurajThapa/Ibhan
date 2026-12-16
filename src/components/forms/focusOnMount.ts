/** Give to a heading's ref (with tabIndex -1) so screen readers hear what replaced a form. */
export function focusOnMount(heading: HTMLElement | null): void {
  heading?.focus();
}
