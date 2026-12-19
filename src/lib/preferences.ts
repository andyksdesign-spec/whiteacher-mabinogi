import { useEffect, useState } from 'react';

const KR_STORAGE_KEY = 'whiteacher_show_kr_upcoming';
const THEME_STORAGE_KEY = 'whiteacher_theme';

export function getShowKrUpcoming(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(KR_STORAGE_KEY) === 'true';
}

export function setShowKrUpcoming(next: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KR_STORAGE_KEY, next ? 'true' : 'false');
  window.dispatchEvent(new CustomEvent('erinn:kr-toggle', { detail: next }));
}

export function useShowKrUpcoming(): [boolean, (next: boolean) => void] {
  const [showKr, setShowKr] = useState(false);

  useEffect(() => {
    setShowKr(getShowKrUpcoming());
    const handler = (e: Event) => {
      const custom = e as CustomEvent<boolean>;
      setShowKr(Boolean(custom.detail));
    };
    window.addEventListener('erinn:kr-toggle', handler);
    return () => window.removeEventListener('erinn:kr-toggle', handler);
  }, []);

  const update = (next: boolean) => {
    setShowKr(next);
    setShowKrUpcoming(next);
  };

  return [showKr, update];
}

export function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return 'light'; // 預設為愛爾琳奇幻手札明亮暖色
}

export function applyTheme(theme: 'light' | 'dark'): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
  window.dispatchEvent(new CustomEvent('erinn:theme-change', { detail: theme }));
}
