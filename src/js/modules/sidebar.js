/**
 * Panel lateral retractil y accesible.
 *
 * En escritorio (>= 900px) el panel esta siempre visible y el CSS ignora la
 * clase de apertura; en movil se comporta como un cajon con overlay, cierre con
 * Escape y devolucion del foco al boton que lo abrio.
 */

const DESKTOP_QUERY = '(min-width: 900px)';

/**
 * @param {object} elements
 * @param {HTMLElement} elements.panel
 * @param {HTMLButtonElement} elements.toggle
 * @param {HTMLElement} elements.overlay
 * @returns {{open: () => void, close: () => void, toggle: () => void, isOpen: () => boolean}}
 */
export function createSidebar({ panel, toggle, overlay }) {
  const desktop = window.matchMedia(DESKTOP_QUERY);
  let isOpen = false;

  function sync() {
    panel.classList.toggle('sidebar--open', isOpen);
    overlay.classList.toggle('sidebar-overlay--visible', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    // En escritorio el panel siempre esta en el flujo: no debe quedar oculto a
    // lectores de pantalla por el estado del cajon movil.
    panel.removeAttribute('aria-hidden');
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    sync();
    panel.querySelector('button, [href], input, select, textarea')?.focus();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    sync();
    if (!desktop.matches) toggle.focus();
  }

  toggle.addEventListener('click', () => (isOpen ? close() : open()));
  overlay.addEventListener('click', close);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  // Al pasar a escritorio el cajon deja de tener sentido: se cierra para no
  // dejar el overlay activo bloqueando los clics.
  desktop.addEventListener('change', (event) => {
    if (event.matches) close();
  });

  sync();

  return {
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    isOpen: () => isOpen,
  };
}
