import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';

export const Footer: React.FC = () => {
  const { t } = useI18n();

  return (
    <footer className="border-t border-gold-300/40 bg-maroon-900 text-stone-200 mt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-400 text-maroon-900 font-serif font-bold">
                தி
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-gold-300">{t.brand.name}</h3>
                <p className="text-xs text-stone-300">{t.brand.tagline}</p>
              </div>
            </div>
            <p className="text-sm text-stone-300 max-w-md leading-relaxed">
              {t.footer.safetyNote}
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg bg-maroon-800/80 border border-gold-400/30 px-3 py-1.5 text-xs text-gold-200">
              <ShieldCheck className="h-4 w-4 text-gold-400" />
              <span>{t.common.disclaimerHoroscope}</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-serif text-sm font-semibold text-gold-300 uppercase tracking-wider">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-stone-300">
              <li><Link to="/about" className="hover:text-gold-300">{t.footer.about}</Link></li>
              <li><Link to="/how-it-works" className="hover:text-gold-300">{t.nav.howItWorks}</Link></li>
              <li><Link to="/membership" className="hover:text-gold-300">{t.nav.membership}</Link></li>
              <li><Link to="/register" className="hover:text-gold-300">{t.nav.register}</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="font-serif text-sm font-semibold text-gold-300 uppercase tracking-wider">
              Legal & Support
            </h4>
            <ul className="space-y-2 text-sm text-stone-300">
              <li><Link to="/privacy-policy" className="hover:text-gold-300">{t.footer.privacy}</Link></li>
              <li><Link to="/terms" className="hover:text-gold-300">{t.footer.terms}</Link></li>
              <li><Link to="/contact" className="hover:text-gold-300">{t.footer.contact}</Link></li>
              <li><Link to="/admin/login" className="hover:text-gold-300">{t.nav.adminPortal}</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-maroon-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
          <p>© {new Date().getFullYear()} {t.footer.rights}</p>
          <p>Traditional Tamil Matrimony • ₹100 Transparent Registration</p>
        </div>
      </div>
    </footer>
  );
};
