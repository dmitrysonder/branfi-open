import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const testimonials = [
  {
    id: 1,
    content: 'testimonials.quote1',
    author: 'testimonials.author1',
    role: 'testimonials.role1',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
    gradient: 'from-blue-500/10 to-primary-500/10',
  },
  {
    id: 2,
    content: 'testimonials.quote2',
    author: 'testimonials.author2',
    role: 'testimonials.role2',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Anita',
    gradient: 'from-primary-500/10 to-secondary-500/10',
  },
  {
    id: 3,
    content: 'testimonials.quote3',
    author: 'testimonials.author3',
    role: 'testimonials.role3',
    image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=John',
    gradient: 'from-secondary-500/10 to-blue-500/10',
  },
];

export const Testimonials = () => {
  const { t } = useTranslation();

  return (
    <section className="py-24 bg-section-gradient from-page-bg via-white to-page-bg">
      <div className="container">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: {
                staggerChildren: 0.2,
              },
            },
          }}
          className="mx-auto max-w-7xl px-6 lg:px-8"
        >
          <motion.div variants={fadeIn} className="text-center mb-16">
            <h2 className="font-display text-4xl sm:text-5xl font-bold mb-4 bg-gradient-text text-transparent bg-clip-text">
              {t('testimonials.title')}
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              {t('testimonials.subtitle')}
            </p>
          </motion.div>
          <motion.div
            variants={fadeIn}
            className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-8 sm:gap-12 lg:mx-0 lg:max-w-none lg:grid-cols-3"
          >
            {testimonials.map((testimonial) => (
              <motion.div
                key={testimonial.id}
                whileHover={{ y: -5 }}
                className={`flex flex-col justify-between bg-gradient-to-br ${testimonial.gradient} p-8 shadow-sm hover:shadow-xl transition-all duration-300 rounded-2xl backdrop-blur-sm border border-white/20`}
              >
                <div>
                  <div className="flex items-center gap-x-4 mb-8">
                    <div className="relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-full blur-lg opacity-30" />
                      <img
                        className="relative h-16 w-16 rounded-full border-2 border-white shadow-lg"
                        src={testimonial.image}
                        alt=""
                      />
                    </div>
                    <div>
                      <div className="font-display text-lg font-semibold text-gray-900">
                        {t(testimonial.author)}
                      </div>
                      <div className="text-sm text-gray-600 font-medium">
                        {t(testimonial.role)}
                      </div>
                    </div>
                  </div>
                  <blockquote className="text-gray-700 italic leading-relaxed relative">
                    <span className="absolute -top-4 -left-2 text-6xl text-primary-300/20">"</span>
                    <span className="relative z-10">{t(testimonial.content)}</span>
                  </blockquote>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}; 