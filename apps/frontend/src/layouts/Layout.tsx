import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Helmet } from "react-helmet-async";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { SEO } from "../components/SEO";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { StyleToggle } from "../components/StyleToggle";
import logo from "../assets/logo.png";

interface LayoutProps {
  children: ReactNode;
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  url?: string;
}

const Header = () => {
  const { t } = useTranslation();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-page-bg/80 backdrop-blur-sm border-b border-gray-200">
      <nav className="container flex items-center justify-between h-16 px-3 sm:px-6">
        <div className="flex items-center space-x-3 sm:space-x-6">
          <a href="/" className="flex items-center space-x-2">
            <img src={logo} alt="BranFi Logo" className="h-6 sm:h-8 w-auto" />
            <span className="text-lg sm:text-2xl font-bold bg-gradient-text text-transparent bg-clip-text">
              BranFi
            </span>
          </a>
          <div className="flex items-center space-x-1 sm:space-x-2">
            <StyleToggle />
            <span
              className={`hidden sm:block text-sm font-medium transition-colors duration-300 text-gray-600`}
            >
              {t("simpleMode")}
            </span>
          </div>
        </div>
        <div className="flex items-center space-x-2 sm:space-x-4">
          <LanguageSwitcher />
          <a
            href="https://t.me/BranFi_bot"
            target="_blank"
            rel="noopener noreferrer"
            className="button-primary text-xs sm:text-sm px-2 sm:px-4 py-1 sm:py-2"
          >
            <span className="hidden sm:inline">{t("hero.cta")}</span>
            <span className="sm:hidden">Telegram</span>
          </a>
        </div>
      </nav>
    </header>
  );
};

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="bg-gradient-to-b from-white to-blue-50 border-t border-blue-100">
      <div className="container py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          {/* Brand section */}
          <div className="lg:col-span-1">
            <div className="flex items-center space-x-2 mb-4">
              <img src={logo} alt="BranFi Logo" className="h-8 w-auto" />
              <span className="text-2xl font-bold bg-gradient-text text-transparent bg-clip-text">
                BranFi
              </span>
            </div>
            <p className="text-gray-600 flex items-center">
              {t("footer.madeWith")}
              <span className="text-red-500 animate-pulse ml-1">♥️</span>
            </p>
          </div>

          {/* Product section */}
          <div>
            <h3 className="text-gray-900 font-semibold mb-4">Product</h3>
            <ul className="space-y-3">
              <li>
                <a
                  href="https://t.me/BranFi_bot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-600 hover:text-primary-600 transition-colors flex items-center space-x-1"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .24z" />
                  </svg>
                  <span>{t("footer.links.telegram")}</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Legal section */}
          <div>
            <h3 className="text-gray-900 font-semibold mb-4">Legal</h3>
            <ul className="space-y-3">
              <li>
                <a
                  href="/privacy"
                  className="text-gray-600 hover:text-primary-600 transition-colors"
                >
                  {t("footer.links.privacy")}
                </a>
              </li>
              <li>
                <a
                  href="/disclaimer"
                  className="text-gray-600 hover:text-primary-600 transition-colors"
                >
                  {t("footer.links.disclaimer")}
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  className="text-gray-600 hover:text-primary-600 transition-colors"
                >
                  {t("footer.links.terms")}
                </a>
              </li>
            </ul>
          </div>

          {/* Contact section */}
          <div>
            <h3 className="text-gray-900 font-semibold mb-4">Contact</h3>
            <a
              href="mailto:support@branfi.com"
              className="text-gray-600 hover:text-primary-600 transition-colors flex items-center space-x-1"
            >
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span>{t("footer.links.contact")}</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export const Layout = ({
  children,
  title,
  description,
  keywords,
  image,
  url,
}: LayoutProps) => {
  return (
    <div className="min-h-screen flex flex-col">
      <Helmet>
        {/* Preconnect to external resources */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link rel="preconnect" href="https://t.me" />

        {/* Performance optimizations */}
        <link rel="dns-prefetch" href="https://fonts.googleapis.com" />
        <link rel="dns-prefetch" href="https://fonts.gstatic.com" />
        <link rel="dns-prefetch" href="https://t.me" />
      </Helmet>
      <SEO
        title={title}
        description={description}
        keywords={keywords}
        image={image}
        url={url}
      />
      <Header />
      <Breadcrumbs />
      <motion.main
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex-grow pt-16"
      >
        {children}
      </motion.main>
      <Footer />
    </div>
  );
};
