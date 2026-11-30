import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="bg-[#221F1F] text-white/85 border-t border-[#D4AF37]/30 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3 sm:col-span-2 lg:col-span-1">
          <Link to="/" className="flex items-center gap-2 text-white">
            <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
            <span className="font-serif text-lg font-bold">{t('brand')}</span>
          </Link>
          <p className="text-sm text-white/70 leading-relaxed">{t('footer.description')}</p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#D4AF37] uppercase tracking-wider mb-3">
            {t('footer.quickLinks')}
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/" className="hover:text-[#D4AF37]">
                {t('nav.home')}
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-[#D4AF37]">
                {t('nav.about')}
              </Link>
            </li>
            <li>
              <Link to="/how-it-works" className="hover:text-[#D4AF37]">
                {t('nav.howItWorks')}
              </Link>
            </li>
            <li>
              <Link to="/plans" className="hover:text-[#D4AF37]">
                {t('nav.plans')}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#D4AF37] uppercase tracking-wider mb-3">
            {t('footer.supportLinks')}
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/contact" className="hover:text-[#D4AF37]">
                {t('nav.contact')}
              </Link>
            </li>
            <li>
              <Link to="/faq" className="hover:text-[#D4AF37]">
                {t('nav.faq')}
              </Link>
            </li>
            <li>
              <Link to="/privacy-policy" className="hover:text-[#D4AF37]">
                {t('footer.privacy')}
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-[#D4AF37]">
                {t('footer.terms')}
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-2 text-sm">
          <h3 className="text-sm font-semibold text-[#D4AF37] uppercase tracking-wider mb-3">
            {t('contact.officeTitle')}
          </h3>
          <p className="text-white/75">{t('contact.officeAddress')}</p>
          <p className="text-white/75">{t('contact.officeEmail')}</p>
          <p className="text-white/75">{t('contact.officeHours')}</p>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-white/60">
        © {new Date().getFullYear()} {t('footer.copyright')}
      </div>
    </footer>
  );
}
