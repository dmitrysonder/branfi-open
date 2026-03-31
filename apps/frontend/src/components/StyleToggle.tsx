import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { Switch } from '@headlessui/react';

export const StyleToggle = () => {
  const { i18n } = useTranslation();
  const [isSimple, setIsSimple] = useState(false);

  useEffect(() => {
    const currentLang = i18n.language;
    const isCurrentlySimple = currentLang.endsWith('-simple');
    setIsSimple(isCurrentlySimple);
  }, [i18n.language]);

  const toggleStyle = () => {
    const currentLang = i18n.language;
    const baseLang = currentLang.split('-')[0];
    const newLang = isSimple ? baseLang : `${baseLang}-simple`;
    i18n.changeLanguage(newLang);
    setIsSimple(!isSimple);
  };

  return (
    <Switch
      checked={isSimple}
      onChange={toggleStyle}
      className={`${
        isSimple ? 'bg-gradient-to-r from-primary-600 to-secondary-500' : 'bg-gradient-to-r from-gray-200 to-gray-300'
      } relative inline-flex h-6 w-11 items-center rounded-full transition-colors`}
    >
      <span className="sr-only">{isSimple ? "Make it professional" : "Make it simple"}</span>
      <span
        className={`${
          isSimple ? 'translate-x-6' : 'translate-x-1'
        } inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform`}
      />
    </Switch>
  );
};

export default StyleToggle; 