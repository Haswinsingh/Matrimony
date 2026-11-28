import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { ErrorState } from '@/components/ui/StateBlocks';
import { firebaseConfigStatus } from '@/lib/firebase';

export const PublicLayout: React.FC = () => (
  <div className="min-h-screen flex flex-col bg-warm-white dark:bg-stone-950">
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 rounded-lg bg-maroon-700 px-3 py-2 text-xs font-semibold text-white"
    >
      Skip to main content
    </a>
    <Navbar />
    {firebaseConfigStatus?.diagnosticMessage && (
      <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 pt-3">
        <ErrorState message={firebaseConfigStatus.diagnosticMessage} />
      </div>
    )}
    <main id="main-content" className="flex-1">
      <Outlet />
    </main>
    <Footer />
  </div>
);
