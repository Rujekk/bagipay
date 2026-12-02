'use client';

import '@rainbow-me/rainbowkit/styles.css';
import {
  RainbowKitProvider,
  darkTheme,
  lightTheme,
} from '@rainbow-me/rainbowkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { WagmiProvider } from 'wagmi';
import { wagmiConfig } from '@/lib/wagmi';

const queryClient = new QueryClient();

export type ThemeMode = 'dark' | 'light';

const ThemeContext = createContext<{
  mode: ThemeMode;
  toggle: () => void;
}>({ mode: 'dark', toggle: () => undefined });

export function useTheme(): { mode: ThemeMode; toggle: () => void } {
  return useContext(ThemeContext);
}

export default function Providers({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('dark');

  useEffect(() => {
    const saved = window.localStorage.getItem('bagipay:theme');
    if (saved === 'light' || saved === 'dark') {
      setMode(saved);
      document.documentElement.dataset.theme = saved;
    }
  }, []);

  const toggle = () => {
    setMode((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem('bagipay:theme', next);
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={
            mode === 'dark'
              ? darkTheme({ accentColor: '#10b981' })
              : lightTheme({ accentColor: '#059669' })
          }
        >
          <ThemeContext.Provider value={{ mode, toggle }}>
            {children}
          </ThemeContext.Provider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
