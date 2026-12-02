import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Providers from '@/components/Providers';
import Navbar from '@/components/Navbar';
import NetworkGuard from '@/components/NetworkGuard';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'BagiPay — Pay & Split on Aevum',
  description:
    'Decentralized payments on the QDay Aevum Testnet: send tUSD8, share payment links & QR codes, and split bills with friends.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className={`${inter.variable} ${mono.variable} font-sans antialiased`}>
        <Providers>
          <Navbar />
          <NetworkGuard />
          {children}
        </Providers>
      </body>
    </html>
  );
}
