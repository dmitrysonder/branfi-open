import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Layout } from '../layouts/Layout';
import type { LimitationsSection, RegularSection } from '../i18n/types';

export const Disclaimer = () => {
  const { t } = useTranslation();
  const sections = t('disclaimer.sections', { returnObjects: true }) as Record<string, RegularSection | LimitationsSection>;

  return (
    <Layout
      title={t('disclaimer.title')}
      description={t('disclaimer.sections.contentAggregation.content')}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="section"
      >
        <div className="container">
          <div className="mx-auto max-w-3xl">
            <h1 className="text-4xl font-bold mb-8">{t('disclaimer.title')}</h1>
            
            <div className="prose prose-lg">
              {Object.entries(sections).map(([key, section]) => (
                <div key={key} className="mb-8">
                  <h2>{section.title}</h2>
                  <p>{section.content}</p>
                  {'list' in section && (
                    <ul>
                      {section.list.map((item: string, index: number) => (
                        <li key={index}>{item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </Layout>
  );
}; 