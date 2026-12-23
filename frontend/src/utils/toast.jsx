import { lazy, Suspense } from 'react';
import { useTheme } from '../context/ThemeContext';

let goeyPromise = null;
let goeyModule = null;
let toastActivated = false;
const activationListeners = new Set();

export const subscribeToastActivation = (listener) => {
  if (toastActivated) {
    listener();
    return () => {};
  }
  activationListeners.add(listener);
  return () => activationListeners.delete(listener);
};

const notifyToastActivated = () => {
  if (toastActivated) return;
  toastActivated = true;
  activationListeners.forEach((cb) => cb());
  activationListeners.clear();
};

const loadGoey = () => {
  notifyToastActivated();
  if (goeyModule) return Promise.resolve(goeyModule);
  if (!goeyPromise) {
    goeyPromise = Promise.all([
      import('goey-toast'),
      import('goey-toast/styles.css'),
    ]).then(([mod]) => {
      goeyModule = mod;
      return mod;
    });
  }
  return goeyPromise;
};

const dispatchToast = (method, ...args) => {
  if (goeyModule?.gooeyToast) {
    notifyToastActivated();
    return method
      ? goeyModule.gooeyToast[method](...args)
      : goeyModule.gooeyToast(...args);
  }
  return loadGoey().then((mod) =>
    method ? mod.gooeyToast[method](...args) : mod.gooeyToast(...args)
  );
};

export const TOAST_ICONS = {
  join: '👋',
  leave: '🚪',
  message: '💬',
  voice_call: '📞',
  video_call: '📹',
  mic_muted: '🔇',
  mic_unmuted: '🎙️',
  camera_off: '🚫',
  camera_on: '📷',
  screenshare: '🖥️',
  warning: '⚠️',
  error: '❌',
  success: '✅',
  default: '🔔',
  info: 'ℹ️',
};

export const toast = (title, options = {}) => {
  return dispatchToast(null, title, {
    duration: 4000,
    showProgress: true,
    showTimestamp: true,
    preset: 'bouncy',
    ...options,
  });
};

toast.success = (title, options = {}) => {
  return dispatchToast('success', title, {
    duration: 4000,
    showProgress: true,
    showTimestamp: true,
    preset: 'bouncy',
    ...options,
  });
};

toast.error = (title, options = {}) => {
  return dispatchToast('error', title, {
    duration: 5000,
    showProgress: true,
    showTimestamp: true,
    preset: 'bouncy',
    ...options,
  });
};

toast.warning = (title, options = {}) => {
  return dispatchToast('warning', title, {
    duration: 4500,
    showProgress: true,
    showTimestamp: true,
    preset: 'bouncy',
    ...options,
  });
};

toast.info = (title, options = {}) => {
  return dispatchToast('info', title, {
    duration: 4000,
    showProgress: true,
    showTimestamp: true,
    preset: 'bouncy',
    ...options,
  });
};

toast.promise = (promise, data) => {
  return dispatchToast('promise', promise, data);
};

toast.dismiss = (id) => {
  return dispatchToast('dismiss', id);
};

toast.update = (id, options) => {
  return dispatchToast('update', id, options);
};

toast.notify = (title, message = '', type = 'info', extraOptions = {}) => {
  const icon = TOAST_ICONS[type] || TOAST_ICONS.default;
  const options = {
    description: message || undefined,
    icon,
    duration: type === 'error' ? 5000 : 4000,
    showProgress: true,
    showTimestamp: true,
    preset: 'bouncy',
    ...extraOptions,
  };

  switch (type) {
    case 'success':
      return dispatchToast('success', title, options);
    case 'error':
      return dispatchToast('error', title, options);
    case 'warning':
    case 'mic_muted':
    case 'camera_off':
      return dispatchToast('warning', title, options);
    case 'join':
    case 'leave':
    case 'message':
    case 'voice_call':
    case 'video_call':
    case 'screenshare':
    case 'mic_unmuted':
    case 'camera_on':
    case 'info':
      return dispatchToast('info', title, options);
    default:
      return dispatchToast(null, title, options);
  }
};

const LazyGooeyToaster = lazy(() =>
  loadGoey().then((mod) => ({ default: mod.GooeyToaster }))
);

export function AppGooeyToaster() {
  const themeContext = useTheme();
  const themeMode = themeContext?.resolvedMode || 'dark';

  return (
    <Suspense fallback={null}>
      <LazyGooeyToaster
        position="top-center"
        theme={themeMode === 'light' ? 'light' : 'dark'}
        closeButton
        showProgress
        showTimestamp
        duration={4000}
        preset="bouncy"
        gap={10}
        offset="max(16px, env(safe-area-inset-top, 16px))"
      />
    </Suspense>
  );
}

export default toast;
