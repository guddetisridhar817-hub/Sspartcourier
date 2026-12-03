const RINGTONE_URL =
  'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3';

let audioEl: HTMLAudioElement | null = null;
let fallbackInterval: number | null = null;
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSynthChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const freqs = [880, 1174.66]; // Clear A5 -> D6 chime
  freqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.16);
    gain.gain.setValueAtTime(0.001, now + i * 0.16);
    gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.16 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.16 + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.16);
    osc.stop(now + i * 0.16 + 0.3);
  });
}

function startSynthLoop() {
  if (fallbackInterval !== null) return;
  playSynthChime();
  fallbackInterval = window.setInterval(() => {
    playSynthChime();
  }, 1600);
}

export function stopBookingAlert(): void {
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  if (fallbackInterval !== null) {
    window.clearInterval(fallbackInterval);
    fallbackInterval = null;
  }
}

export async function unlockAlertAudioAndNotifications(): Promise<
  NotificationPermission | 'unsupported'
> {
  getAudioContext();
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'default') {
    try {
      return await Notification.requestPermission();
    } catch {
      return Notification.permission;
    }
  }
  return Notification.permission;
}

export function triggerBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission()
      .then((permission) => {
        if (permission === 'granted') {
          new Notification(title, { body });
        }
      })
      .catch(() => {});
  }
}

export function playBookingAlert(title: string, body: string): void {
  stopBookingAlert();

  if (typeof window !== 'undefined') {
    try {
      if (!audioEl) {
        audioEl = new Audio(RINGTONE_URL);
        audioEl.preload = 'auto';
      }
      audioEl.loop = true;
      audioEl.play().catch(() => {
        // Fallback to synthesized ringtone loop if external audio fails or is blocked
        startSynthLoop();
      });
    } catch {
      startSynthLoop();
    }
  }

  triggerBrowserNotification(title, body);
}

export function playPartnerDutyRingtone(mode: 'login' | 'logout'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (mode === 'login') {
      // Duty ON ringtone (C5 -> E5 -> G5 -> C6)
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + index * 0.12);

        gain.gain.setValueAtTime(0.3, now + index * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.01, now + index * 0.12 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + index * 0.12);
        osc.stop(now + index * 0.12 + 0.35);
      });
    } else {
      // Duty OFF ringtone (G5 -> E5 -> C5)
      const notes = [783.99, 659.25, 523.25];
      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + index * 0.15);

        gain.gain.setValueAtTime(0.3, now + index * 0.15);
        gain.gain.exponentialRampToValueAtTime(0.01, now + index * 0.15 + 0.4);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + index * 0.15);
        osc.stop(now + index * 0.15 + 0.4);
      });
    }
  } catch {
    // Ignore audio context errors on restricted devices
  }
}

let riderDispatchInterval: number | null = null;
let riderDispatchOrderId: string | null = null;

function playUrgentDispatchBurst() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Loud Ola/Uber/Zomato-style triple ascending ringtone burst
    const pattern = [
      { freq: 987.77, start: 0.0, dur: 0.16 },
      { freq: 1318.51, start: 0.18, dur: 0.16 },
      { freq: 1567.98, start: 0.36, dur: 0.28 },
      { freq: 1318.51, start: 0.68, dur: 0.14 },
      { freq: 1567.98, start: 0.84, dur: 0.28 },
    ];

    pattern.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.01, now + start);
      gain.gain.exponentialRampToValueAtTime(0.45, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([320, 140, 320]);
    }
  } catch {
    // Ignore restricted autoplay contexts until user interacts
  }
}

export function playRiderDispatchRingtone(orderId: string): void {
  if (typeof window === 'undefined') return;
  if (riderDispatchInterval !== null && riderDispatchOrderId === orderId) {
    return;
  }

  stopRiderDispatchRingtone();
  riderDispatchOrderId = orderId;
  playUrgentDispatchBurst();
  riderDispatchInterval = window.setInterval(() => {
    playUrgentDispatchBurst();
  }, 1450);
}

export function stopRiderDispatchRingtone(): void {
  if (riderDispatchInterval !== null) {
    window.clearInterval(riderDispatchInterval);
    riderDispatchInterval = null;
  }
  riderDispatchOrderId = null;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // ignore vibration clear errors
    }
  }
}

