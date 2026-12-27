import { signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
export const install = signal<(Event & { prompt(): Promise<void> }) | null>(null);
if (!Capacitor.isNativePlatform())
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (matchMedia('(display-mode: standalone)').matches || localStorage.getItem('fir-install')) return;
    localStorage.setItem('fir-install', '1');
    install.set(event as Event & { prompt(): Promise<void> });
  });
window.addEventListener('appinstalled', () => install.set(null));
