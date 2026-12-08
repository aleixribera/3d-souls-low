// The installed app round the open world (finish-line row 16): the page installs to the home screen as its own app
// (assets/app/open-world.webmanifest), full screen and sideways. The menu offers the install: Android's own prompt
// when the browser has one, the Share sheet's words on an iPhone, nothing once installed or on a desktop.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

export function installOffer(button: HTMLButtonElement, how: HTMLElement): void {
  const media = (q: string) => { try { return matchMedia(q).matches; } catch { return false; } };
  const standalone = media('(display-mode: standalone)') || media('(display-mode: fullscreen)') || (navigator as { standalone?: boolean }).standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let ev: InstallEvent | null = null;
  const show = () => {
    button.hidden = standalone || !ev;
    how.textContent = !standalone && !ev && ios ? 'Play it full screen: Share, then Add to Home Screen.' : '';
  };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e as InstallEvent; show(); });
  addEventListener('appinstalled', () => { ev = null; show(); });
  button.addEventListener('click', async () => {
    const e = ev; if (!e) return;
    ev = null;
    try { await e.prompt(); await e.userChoice; } catch { /* the browser declined to show it */ }
    show();
  });
  show();
}
