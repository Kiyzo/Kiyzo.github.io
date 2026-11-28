export function initDpad(onToken: (token: string) => void): void {
  const panel = document.querySelector<HTMLElement>('#led-panel');
  const dpad = document.querySelector<HTMLElement>('#dpad');
  if (!panel || !dpad) return;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  panel.addEventListener('pointerdown', (event) => {
    if ((event as PointerEvent).pointerType === 'mouse' && event.button !== 0) return;
    cancel();
    timer = setTimeout(() => {
      dpad.hidden = false;
      cancel();
    }, 600);
  });
  panel.addEventListener('pointerup', cancel);
  panel.addEventListener('pointercancel', cancel);
  panel.addEventListener('pointerleave', cancel);
  panel.addEventListener('contextmenu', (event) => event.preventDefault());

  for (const button of dpad.querySelectorAll<HTMLButtonElement>('button[data-token]')) {
    button.addEventListener('click', () => {
      const token = button.dataset.token;
      if (token) onToken(token);
    });
  }
}
