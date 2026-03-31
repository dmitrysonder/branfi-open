import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { Disclosure, Transition } from '@headlessui/react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

const questions = ['free', 'sources', 'streams', 'customization', 'time', 'subscription', 'language'];

export const FAQ = () => {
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
        staggerChildren: 0.15,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <section className="section bg-section-gradient from-page-bg via-white to-page-bg" ref={ref}>
      <div className="container">
        <motion.div
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
          variants={containerVariants}
        >
          <motion.div variants={itemVariants} className="text-center mb-16">
            <h2 className="font-display text-4xl sm:text-5xl font-bold bg-gradient-text text-transparent bg-clip-text">
              {t('faq.title')}
            </h2>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="mx-auto max-w-3xl space-y-4"
          >
            {questions.map((q, index) => (
              <Disclosure as="div" key={q} defaultOpen={index === 0}>
                {({ open }) => (
                  <div className="rounded-xl border border-gray-100 bg-white/80 shadow-sm transition-all duration-300 hover:scale-[1.01] hover:shadow-lg">
                    <Disclosure.Button className="flex w-full items-center justify-between p-6 text-left group">
                      <span className="text-xl font-display font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                        {t(`faq.questions.${q}.q`)}
                      </span>
                      <ChevronDownIcon
                        className={`h-6 w-6 text-primary-500 transition-all duration-300 ${
                          open ? 'rotate-180 transform' : ''
                        } group-hover:text-primary-600 group-hover:scale-110`}
                      />
                    </Disclosure.Button>
                    <Transition
                      enter="transition duration-200 ease-out"
                      enterFrom="transform scale-95 opacity-0"
                      enterTo="transform scale-100 opacity-100"
                      leave="transition duration-100 ease-out"
                      leaveFrom="transform scale-100 opacity-100"
                      leaveTo="transform scale-95 opacity-0"
                    >
                      <Disclosure.Panel className="px-6 pb-6 text-base text-gray-600 leading-relaxed">
                        {t(`faq.questions.${q}.a`)}
                      </Disclosure.Panel>
                    </Transition>
                  </div>
                )}
              </Disclosure>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
