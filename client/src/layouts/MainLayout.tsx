import { Outlet } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';

export function MainLayout() {
  return (
    <div className="min-h-screen tm-ambient-canvas text-[#25212A] flex flex-col relative overflow-x-clip">
      {/* Subtle atmospheric decorative orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 -left-24 w-96 h-96 rounded-full bg-[#C46A8B]/15 blur-3xl z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 -right-32 w-[28rem] h-[28rem] rounded-full bg-[#D9A441]/12 blur-3xl z-0"
      />

      <Navbar />
      <main className="flex-1 relative z-10">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
