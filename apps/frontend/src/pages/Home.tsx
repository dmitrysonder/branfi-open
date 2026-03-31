import { useTranslation } from 'react-i18next';
import { Layout } from '../layouts/Layout';
import { Hero } from '../components/sections/Hero';
import { HowItWorks } from '../components/sections/HowItWorks';
import { Examples } from '../components/sections/Examples';
import { FAQ } from '../components/sections/FAQ';
import Comparison from '../components/sections/Comparison';
// import { Testimonials } from '../components/sections/Testimonials';

export const Home = () => {
  const { t } = useTranslation();

  return (
    <Layout
      title={t('seo.defaultTitle')}
      description={t('seo.defaultDescription')}
      keywords={t('seo.defaultKeywords')}
    >
      <Hero />
      <HowItWorks />
      <Examples />
      {/* <Testimonials /> */}
      <FAQ />
      <Comparison />
    </Layout>
  );
}; 