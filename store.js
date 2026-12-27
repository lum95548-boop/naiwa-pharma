// 奶蛙药理 · 本地持久化存储（背诵打卡、刷题统计、错题本、深色模式）与原生安卓桥接

const STORAGE_KEY = 'naiwa_pharma_state_v1';

export function isNativeApp() {
  return Boolean(
    window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
  );
}

export async function syncStatusBar(dark) {
  if (!isNativeApp()) return;
  try {
    const StatusBar = window.Capacitor?.Plugins?.StatusBar;
    if (!StatusBar) return;
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: dark ? 'DARK' : 'LIGHT' });
    await StatusBar.setBackgroundColor({ color: dark ? '#0D1715' : '#F6FBF9' });
  } catch {}
}

export async function haptic(type = 'light') {
  try {
    const Haptics = window.Capacitor?.Plugins?.Haptics;
    if (isNativeApp() && Haptics) {
      if (type === 'success') await Haptics.notification({ type: 'SUCCESS' });
      else if (type === 'warning') await Haptics.notification({ type: 'WARNING' });
      else await Haptics.impact({ style: 'LIGHT' });
      return;
    }
    if (navigator.vibrate) navigator.vibrate(type === 'success' ? [16, 30, 18] : 12);
  } catch {}
}

export function registerBackButton(handler) {
  if (!isNativeApp()) return;
  try {
    const App = window.Capacitor?.Plugins?.App;
    if (!App) return;
    App.addListener('backButton', () => {
      if (!handler()) App.exitApp();
    });
  } catch {}
}

export function loadProgress(initialWrongIds = []) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        masteredPoints: parsed.masteredPoints || [],
        masteredTerms: parsed.masteredTerms || [],
        masteredEssays: parsed.masteredEssays || [],
        doneQuestions: parsed.doneQuestions || {}, // { qId: true/false }
        wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [...initialWrongIds],
        darkMode: Boolean(parsed.darkMode)
      };
    }
  } catch {}
  return {
    masteredPoints: [],
    masteredTerms: [],
    masteredEssays: [],
    doneQuestions: {},
    wrongIds: [...initialWrongIds],
    darkMode: false
  };
}

export function saveProgress(prog) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
  } catch {}
}
