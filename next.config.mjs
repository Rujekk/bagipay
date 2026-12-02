import path from 'node:path';
import { fileURLToPath } from 'node:url';

const stubPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'stubs/empty-module.js',
);

const pagesExport = process.env.PAGES_EXPORT === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // GitHub Pages static export (PAGES_EXPORT=1 only): the app is fully
  // client-side, so it can ship as static files under /bagipay/.
  // The normal build (Vercel etc.) is unaffected.
  ...(pagesExport
    ? {
        output: 'export',
        basePath: '/bagipay',
        assetPrefix: '/bagipay/',
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
  eslint: { ignoreDuringBuilds: true },
  webpack: (config, { webpack }) => {
    // wagmi / WalletConnect pull in a few optional native-ish deps that are
    // not needed in the browser bundle.
    config.externals.push('pino-pretty', 'lokijs', 'encoding');
    // RainbowKit bundles wagmi's Base-account connector, whose Coinbase CDP
    // SDK optionally imports x402 payment packages that are not installed.
    // BagiPay never offers that wallet, so replace that whole optional
    // branch with an empty stub module.
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /^@x402\//,
        stubPath,
      ),
      new webpack.NormalModuleReplacementPlugin(
        /^@coinbase\/cdp-sdk/,
        stubPath,
      ),
      // wagmi's MetaMask connector optionally imports React Native storage;
      // it falls back to localStorage in browsers, so stub it for the web.
      new webpack.NormalModuleReplacementPlugin(
        /^@react-native-async-storage\/async-storage$/,
        stubPath,
      ),
    );
    return config;
  },
};

export default nextConfig;
