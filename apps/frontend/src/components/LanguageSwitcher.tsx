import { useTranslation } from 'react-i18next';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { GlobeAltIcon } from '@heroicons/react/24/outline';

const languages = [
  { code: 'en', name: 'English' },
  { code: 'ru', name: 'Русский' },
  { code: 'fr', name: 'Français' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'pt', name: 'Português' },
  { code: 'vi', name: 'Tiếng Việt' },
];

export const LanguageSwitcher = () => {
  const { i18n } = useTranslation();

  const getCurrentLanguageName = () => {
    const currentLang = i18n.language;
    const baseLang = currentLang.split('-')[0];
    const language = languages.find((lang) => lang.code === baseLang);
    return language?.name || 'Language';
  };

  const getCurrentLanguageCode = () => {
    const currentLang = i18n.language;
    const baseLang = currentLang.split('-')[0];
    return baseLang.toUpperCase();
  };

  const handleLanguageChange = (langCode: string) => {
    const currentLang = i18n.language;
    const isSimple = currentLang.endsWith('-simple');
    const newLang = isSimple ? `${langCode}-simple` : langCode;
    i18n.changeLanguage(newLang);
  };

  return (
    <Menu as="div" className="relative inline-block text-left">
      <Menu.Button className="inline-flex items-center rounded-md bg-white px-2 sm:px-3 py-1 sm:py-2 text-xs sm:text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50">
        <GlobeAltIcon className="h-4 sm:h-5 w-4 sm:w-5 mr-1" />
        <span className="hidden sm:inline">{getCurrentLanguageName()}</span>
        <span className="sm:hidden">{getCurrentLanguageCode()}</span>
      </Menu.Button>

      <Transition
        as={Fragment}
        enter="transition ease-out duration-100"
        enterFrom="transform opacity-0 scale-95"
        enterTo="transform opacity-100 scale-100"
        leave="transition ease-in duration-75"
        leaveFrom="transform opacity-100 scale-100"
        leaveTo="transform opacity-0 scale-95"
      >
        <Menu.Items className="absolute right-0 z-10 mt-2 w-40 origin-top-right rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
          <div className="py-1">
            {languages.map((language) => {
              const currentLang = i18n.language;
              const baseLang = currentLang.split('-')[0];
              const isActive = baseLang === language.code;

              return (
                <Menu.Item key={language.code}>
                  {({ active }) => (
                    <button
                      onClick={() => handleLanguageChange(language.code)}
                      className={`${
                        active ? 'bg-gray-100' : ''
                      } ${
                        isActive ? 'text-primary-600' : 'text-gray-900'
                      } group flex w-full items-center px-4 py-2 text-sm`}
                    >
                      {language.name}
                    </button>
                  )}
                </Menu.Item>
              );
            })}
          </div>
        </Menu.Items>
      </Transition>
    </Menu>
  );
}; 