import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="mt-20 px-3 sm:px-6 pb-6 relative z-10">
      <div className="max-w-7xl mx-auto glass-dark text-white/85 rounded-[28px] overflow-hidden">
        <div className="px-6 sm:px-10 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8B2452] to-[#C46A8B] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-[#D9A441]" />
              </div>
              <span className="font-serif text-xl font-bold">{t('brand')}</span>
            </Link>
            <p className="text-sm text-white/70 leading-relaxed">{t('footer.description')}</p>
            <LanguageSwitcher className="!bg-white/10 !border-white/20 !text-white hover:!bg-white/20" />
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#D9A441] uppercase tracking-wider mb-3.5">
              {t('footer.quickLinks')}
            </h3>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/" className="hover:text-[#D9A441] transition-colors">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#D9A441] transition-colors">
                  {t('nav.about')}
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-[#D9A441] transition-colors">
                  {t('nav.howItWorks')}
                </Link>
              </li>
              <li>
                <Link to="/plans" className="hover:text-[#D9A441] transition-colors">
                  {t('nav.plans')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#D9A441] uppercase tracking-wider mb-3.5">
              {t('footer.supportLinks')}
            </h3>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/contact" className="hover:text-[#D9A441] transition-colors">
                  {t('nav.contact')}
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:text-[#D9A441] transition-colors">
                  {t('nav.faq')}
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-[#D9A441] transition-colors">
                  {t('footer.privacy')}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#D9A441] transition-colors">
                  {t('footer.terms')}
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="text-xs font-semibold text-[#D9A441] uppercase tracking-wider mb-3.5">
              {t('contact.officeTitle')}
            </h3>
            <p className="text-white/75">{t('contact.officeAddress')}</p>
            <p className="text-white/75">{t('contact.officeEmail')}</p>
            <p className="text-white/75">{t('contact.officeHours')}</p>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 px-6 text-center text-xs text-white/60">
          © {new Date().getFullYear()} {t('footer.copyright')}
        </div>
      </div>
    </footer>
  );
}
