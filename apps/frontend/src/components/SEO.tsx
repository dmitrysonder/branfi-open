import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';

interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  url?: string;
}

export const SEO = ({
  title,
  description,
  keywords,
  image = '/favicon/android-chrome-512x512.png',
  url = 'https://branfi.com',
}: SEOProps) => {
  const { t, i18n } = useTranslation();
  
  const defaultTitle = 'BranFi';
  const defaultDescription = t('seo.defaultDescription');
  const defaultKeywords = t('seo.defaultKeywords');
  
  const siteTitle = title ? `${title} | BranFi` : defaultTitle;
  const metaDescription = description || defaultDescription;
  const metaKeywords = keywords || defaultKeywords;

  // Organization structured data
  const organizationStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    'name': 'BranFi',
    'url': 'https://branfi.com',
    'logo': 'https://branfi.com/favicon/android-chrome-512x512.png',
    'sameAs': [
      'https://t.me/BranFi_bot'
    ],
    'contactPoint': {
      '@type': 'ContactPoint',
      'email': 'support@branfi.com',
      'contactType': 'customer service'
    }
  };

  // Software application structured data
  const softwareStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    'name': 'BranFi',
    'applicationCategory': 'UtilitiesApplication',
    'operatingSystem': 'Any',
    'description': defaultDescription,
    'offers': {
      '@type': 'Offer',
      'price': '0',
      'priceCurrency': 'USD'
    }
  };

  // Website structured data
  const websiteStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    'name': 'BranFi',
    'url': 'https://branfi.com',
    'description': defaultDescription,
    'inLanguage': i18n.language,
    'potentialAction': {
      '@type': 'SearchAction',
      'target': 'https://branfi.com/?q={search_term_string}',
      'query-input': 'required name=search_term_string'
    }
  };

  return (
    <Helmet>
      <html lang={i18n.language} />
      <title>{siteTitle}</title>
      <meta name="description" content={metaDescription} />
      <meta name="keywords" content={metaKeywords} />
      
      {/* Additional SEO meta tags */}
      <meta name="author" content="BranFi Team" />
      <meta name="generator" content="BranFi AI Information Streams" />
      <meta name="subject" content="AI-powered information filtering and news aggregation" />
      <meta name="classification" content="Information Technology" />
      <meta name="category" content="AI, News, Information, Automation" />
      <meta name="language" content={i18n.language} />
      <meta name="distribution" content="global" />
      <meta name="rating" content="general" />
      <meta name="coverage" content="worldwide" />
      <meta name="target" content="professionals, researchers, analysts, content consumers" />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content="website" />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={siteTitle} />
      <meta property="og:description" content={metaDescription} />
      <meta property="og:image" content={image} />
      <meta property="og:site_name" content="BranFi" />
      <meta property="og:locale" content={i18n.language === 'ru' ? 'ru_RU' : 'en_US'} />

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={url} />
      <meta property="twitter:title" content={siteTitle} />
      <meta property="twitter:description" content={metaDescription} />
      <meta property="twitter:image" content={image} />
      <meta name="twitter:creator" content="@BranFi" />

      {/* Additional SEO tags */}
      <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
      <meta name="googlebot" content="index, follow" />
      <meta name="bingbot" content="index, follow" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <link rel="canonical" href={url} />
      
      {/* Preload critical resources */}
      <link rel="preload" href="/favicon/android-chrome-512x512.png" as="image" />

      {/* Structured Data */}
      <script type="application/ld+json">
        {JSON.stringify(organizationStructuredData)}
      </script>
      <script type="application/ld+json">
        {JSON.stringify(softwareStructuredData)}
      </script>
      <script type="application/ld+json">
        {JSON.stringify(websiteStructuredData)}
      </script>
    </Helmet>
  );
}; 