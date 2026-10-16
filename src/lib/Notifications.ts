// Bildirim ve kredi sistemi
// Bildirimler yalnızca kullanıcı açıkça etkinleştirirse çalışır; sayfa açılışında
// izin penceresi ya da "hoş geldin" bildirimi gösterilmez.

const FLAG = "mini_notif_enabled";
let started = false;

const supported = () => typeof window !== "undefined" && "Notification" in window;

export function notificationsEnabled(): boolean {
  try {
    return supported() && Notification.permission === "granted" && localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

/** Kullanıcı jestiyle çağrılır (ayarlardaki anahtar). İzin verilirse true döner. */
export async function enableNotifications(): Promise<boolean> {
  if (!supported()) return false;
  try {
    let perm = Notification.permission;
    if (perm === "default") perm = await Notification.requestPermission();
    if (perm !== "granted") {
      localStorage.setItem(FLAG, "0");
      return false;
    }
    localStorage.setItem(FLAG, "1");
    setupNotifications();
    return true;
  } catch {
    return false;
  }
}

export function disableNotifications() {
  try { localStorage.setItem(FLAG, "0"); } catch {}
}

/** Uygulama açılışında: yalnızca daha önce etkinleştirilmişse zamanlayıcıları kur. */
export function initNotifications() {
  if (notificationsEnabled()) setupNotifications();
}

export function setupNotifications() {
  checkCredits();
  if (started) return;
  started = true;
  setInterval(checkCredits, 3600000);
}

function checkCredits() {
  const today = new Date().toDateString();
  const lastReset = localStorage.getItem("mini-credit-date");
  if (lastReset === today) return;
  const hadPrevious = lastReset !== null;
  localStorage.setItem("mini-credit-date", today);
  localStorage.setItem("mini-credits", "100");
  // Yeni güne geçişte, uygulama arka plandaysa bir kez haber ver.
  if (hadPrevious && document.visibilityState === "hidden") {
    showLocalNotification("Günlük hakların yenilendi", "Bugün için kredilerin kullanıma hazır.", "mini-credits");
  }
}

async function showLocalNotification(title: string, body: string, tag: string) {
  if (!notificationsEnabled()) return;
  const options: NotificationOptions = { body, tag, icon: "/icon-192.png", badge: "/icon-192.png" };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return void (await reg.showNotification(title, options));
    new Notification(title, options);
  } catch {}
}

// Güncelleme kontrolü
export async function checkUpdate(): Promise<boolean> {
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/updates?select=version&order=created_at.desc&limit=1`, {
      headers: {
        'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      }
    });
    const data = await res.json();
    const latestVersion = data[0]?.version || '1.0.0';
    const currentVersion = localStorage.getItem('mini-version') || '1.0.0';
    return latestVersion !== currentVersion;
  } catch {
    return false;
  }
}

export function getCredits(): number {
  return parseInt(localStorage.getItem('mini-credits') || '100');
}

export function spendCredit(): boolean {
  const credits = getCredits();
  if (credits > 0) {
    localStorage.setItem('mini-credits', String(credits - 1));
    return true;
  }
  return false;
}
