import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    render?: (...args: unknown[]) => unknown;
    save?: (...args: unknown[]) => unknown;
    refreshDailyFeedback?: (...args: unknown[]) => unknown;
    __pbiHooksInstalled?: boolean;
  }
}

function notifyPowerBIUpdate() {
  window.dispatchEvent(new CustomEvent('pbi:state-updated'));
}

function wrapGlobalFn(key: 'render' | 'save' | 'refreshDailyFeedback') {
  const fn = window[key];
  if (typeof fn === 'function' && !(fn as unknown as { __pbiWrapped?: boolean }).__pbiWrapped) {
    const wrapped = function (this: unknown, ...args: unknown[]) {
      const result = fn.apply(this, args);
      notifyPowerBIUpdate();
      return result;
    };
    (wrapped as unknown as { __pbiWrapped?: boolean }).__pbiWrapped = true;
    window[key] = wrapped;
  }
}

function installPortalHooks() {
  wrapGlobalFn('render');
  wrapGlobalFn('save');
  wrapGlobalFn('refreshDailyFeedback');
}

installPortalHooks();
window.addEventListener('DOMContentLoaded', installPortalHooks);
window.setTimeout(installPortalHooks, 300);

const mountEl = document.createElement('div');
mountEl.id = 'pbiReactRoot';
document.body.appendChild(mountEl);

createRoot(mountEl).render(<App />);
