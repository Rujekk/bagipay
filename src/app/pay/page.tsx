import { Suspense } from 'react';
import PayCheckout from '@/components/PayCheckout';

export const metadata = {
  title: 'Pay with BagiPay — Aevum Checkout',
  description: 'Complete a tUSD8 payment on the QDay Aevum Testnet.',
};

export default function PayPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-xl px-4 py-12">
          <div className="card p-6">
            <div className="skeleton mb-4 h-8 w-40" />
            <div className="skeleton mb-3 h-12 w-full" />
            <div className="skeleton h-12 w-full" />
          </div>
        </main>
      }
    >
      <PayCheckout />
    </Suspense>
  );
}
