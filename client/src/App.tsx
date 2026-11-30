import { useTranslation } from 'react-i18next';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Globe, ShieldCheck } from 'lucide-react';

function LandingPlaceholder() {
  const { t, i18n } = useTranslation();

  const toggleLanguage = () => {
    void i18n.changeLanguage(i18n.language === 'en' ? 'ta' : 'en');
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#221F1F] flex flex-col">
      <header className="bg-[#6B1D2F] text-white border-b border-[#D4AF37]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
            <span className="font-serif text-xl font-bold tracking-wide">{t('brand')}</span>
          </div>
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-sm font-medium transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4 text-[#D4AF37]" />
            <span>{t('language')}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-2xl text-center space-y-6 bg-white p-8 sm:p-12 rounded-2xl shadow-sm border border-[#D4AF37]/30">
          <p className="text-xs uppercase tracking-widest font-semibold text-[#6B1D2F]">
            {t('tagline')}
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#221F1F]">
            {t('heroTitle')}
          </h1>
          <p className="text-base sm:text-lg text-[#221F1F]/75">{t('heroSubtitle')}</p>
        </div>
      </main>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<LandingPlaceholder />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
