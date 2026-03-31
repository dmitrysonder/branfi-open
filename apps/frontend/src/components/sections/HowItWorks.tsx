import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import {
  ChatBubbleBottomCenterTextIcon,
  CursorArrowRaysIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import type { Variants } from 'framer-motion';

const steps = [
  {
    icon: ChatBubbleBottomCenterTextIcon,
    bgColor: 'bg-blue-50',
    iconColor: 'text-blue-500',
  },
  {
    icon: CursorArrowRaysIcon,
    bgColor: 'bg-primary-50',
    iconColor: 'text-primary-500',
  },
  {
    icon: DocumentTextIcon,
    bgColor: 'bg-secondary-50',
    iconColor: 'text-secondary-500',
  },
];

export const HowItWorks = () => {
  const { t } = useTranslation();
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.3,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  const iconVariants: Variants = {
    hover: {
      scale: 1.1,
      rotate: [0, -10, 10, -5, 5, 0],
      transition: {
        duration: 0.5,
        ease: "easeInOut",
        rotate: {
          repeat: 0,
          duration: 0.5,
        },
      },
    },
  };

  return (
    <section className="section bg-section-gradient from-page-bg via-white to-page-bg py-20" ref={ref}>
      <div className="container">
        <motion.div
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
          variants={containerVariants}
        >
          <motion.div variants={itemVariants} className="text-center mb-20">
            <h2 className="font-display text-4xl sm:text-5xl font-bold mb-4 bg-gradient-text text-transparent bg-clip-text">
              {t('howItWorks.title')}
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              {t('howItWorks.subtitle')}
            </p>
          </motion.div>

          <div className="flex flex-col gap-16 max-w-3xl mx-auto">
            {[1, 2, 3].map((step, index) => {
              const Icon = steps[index].icon;
              return (
                <motion.div
                  key={step}
                  variants={itemVariants}
                  className="relative flex items-start group"
                >
                  <div className="flex items-start gap-6">
                    <div className="flex-shrink-0">
                    </div>
                    <div className="flex items-start gap-6">
                      <motion.div
                        whileHover="hover"
                        variants={iconVariants}
                        className={`rounded-2xl p-4 ${steps[index].bgColor} group-hover:shadow-md transition-shadow`}
                      >
                        <Icon
                          className={`h-8 w-8 ${steps[index].iconColor}`}
                          aria-hidden="true"
                        />
                      </motion.div>
                      <div>
                        <h3 className="text-2xl font-display font-semibold text-gray-900 mb-2">
                          {t(`howItWorks.steps.${step}`)}
                        </h3>
                        <p className="text-gray-600 leading-relaxed">
                          {t(`howItWorks.descriptions.${step}`)}
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}; 