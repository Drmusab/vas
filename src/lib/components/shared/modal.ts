/** Native focus trap, Escape semantics and return to the opener for our workspace dialogs. */
export function modal(node: HTMLDialogElement) {
  const opener = document.activeElement;
  node.showModal();
  return {
    destroy() {
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    },
  };
}
