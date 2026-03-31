import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import logo from '../../assets/logo.png';

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const floatAnimation = {
  initial: { y: 0 },
  animate: {
    y: [-10, 10, -10],
    transition: {
      duration: 3,
      repeat: Infinity,
      ease: "easeInOut"
    }
  }
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.2,
    },
  },
  exit: { opacity: 0 },
};

export const Hero = () => {
  const { t, i18n } = useTranslation();

  return (
    <section className="relative overflow-hidden bg-transparent">
      {/* Background decoration */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 hero-gradient" />
      </div>

      <div className="container relative">
        <div className="mx-auto max-w-3xl pt-20 pb-32 sm:pt-32 sm:pb-40">
          <AnimatePresence mode="wait">
            <motion.div
              key={i18n.language}
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="text-center"
            >
              <motion.div
                initial="initial"
                animate="animate"
                variants={floatAnimation}
                className="mx-auto mb-8 w-32 h-32 sm:w-40 sm:h-40"
              >
                <img
                  src={logo}
                  alt="BranFi Logo"
                  className="w-full h-full object-contain drop-shadow-lg"
                />
              </motion.div>
              <motion.h1
                variants={fadeIn}
                className="text-4xl font-bold tracking-tight text-gray-900 sm:text-6xl"
              >
                <span className="bg-gradient-text text-transparent bg-clip-text">BranFi</span> —{' '}
                {t('hero.slogan')}
              </motion.h1>
              <motion.p
                variants={fadeIn}
                className="mt-6 text-lg leading-8 text-gray-600"
              >
                {t('hero.subtitle')}
              </motion.p>
              <motion.div
                variants={fadeIn}
                className="mt-10 flex items-center justify-center gap-x-6"
              >
                <a
                  href="https://t.me/BranFi_bot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-primary"
                >
                  {t('hero.cta')}
                </a>
              </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}; 