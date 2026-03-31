import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import { 
  CommandLineIcon, 
  ArrowPathIcon, 
  DocumentMagnifyingGlassIcon,
  CodeBracketIcon,
  ShieldExclamationIcon,
  ChatBubbleBottomCenterTextIcon,
  ClipboardDocumentIcon,
  ClipboardDocumentCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';
import { useState } from 'react';
import type { Variants } from 'framer-motion';

const examples = [
  {
    icon: CommandLineIcon,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
    gradientFrom: 'from-purple-50',
    gradientTo: 'to-purple-100',
  },
  {
    icon: DocumentMagnifyingGlassIcon,
    color: 'text-indigo-600',
    bgColor: 'bg-indigo-100',
    gradientFrom: 'from-indigo-50',
    gradientTo: 'to-indigo-100',
  },
  {
    icon: ArrowPathIcon,
    color: 'text-cyan-600',
    bgColor: 'bg-cyan-100',
    gradientFrom: 'from-cyan-50',
    gradientTo: 'to-cyan-100',
  },
  {
    icon: CodeBracketIcon,
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-100',
    gradientFrom: 'from-emerald-50',
    gradientTo: 'to-emerald-100',
  },
  {
    icon: ShieldExclamationIcon,
    color: 'text-red-600',
    bgColor: 'bg-red-100',
    gradientFrom: 'from-red-50',
    gradientTo: 'to-red-100',
  },
  {
    icon: ChatBubbleBottomCenterTextIcon,
    color: 'text-amber-600',
    bgColor: 'bg-amber-100',
    gradientFrom: 'from-amber-50',
    gradientTo: 'to-amber-100',
  },
];

export const Examples = () => {
  const { t } = useTranslation();
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });
  const [hoveredExample, setHoveredExample] = useState<number | null>(null);
  const [copiedExample, setCopiedExample] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const itemsPerPage = 3;
  const totalPages = Math.ceil(examples.length / itemsPerPage);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, x: 0 },
    visible: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 0 }
  };

  const customTextVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: {
        duration: 0.6,
        ease: "easeOut"
      }
    },
    hover: {
      scale: 1.02,
      transition: {
        duration: 0.3,
        ease: "easeInOut"
      }
    }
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

  const handleCopy = async (promptNum: number) => {
    const textToCopy = t(`examples.prompts.${promptNum}`);
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedExample(promptNum);
      setTimeout(() => setCopiedExample(null), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const nextPage = () => {
    setCurrentPage((prev) => (prev + 1) % totalPages);
  };

  const prevPage = () => {
    setCurrentPage((prev) => (prev - 1 + totalPages) % totalPages);
  };

  const getCurrentPageItems = () => {
    const start = currentPage * itemsPerPage;
    return [1, 2, 3, 4, 5, 6].slice(start, start + itemsPerPage);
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
            <h2 className="font-display text-4xl sm:text-5xl font-bold mb-4 bg-gradient-text text-transparent bg-clip-text">
              {t('examples.title')}
            </h2>
          </motion.div>

          <div className="relative">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <AnimatePresence mode="wait">
                {getCurrentPageItems().map((promptNum, index) => {
                  const example = examples[index + currentPage * itemsPerPage];
                  const Icon = example.icon;
                  const isHovered = hoveredExample === promptNum;
                  const isCopied = copiedExample === promptNum;
                  
                  return (
                    <motion.div
                      key={promptNum + currentPage}
                      variants={itemVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-white to-gray-50 p-8 shadow-sm hover:shadow-lg transition-all duration-300"
                      onMouseEnter={() => setHoveredExample(promptNum)}
                      onMouseLeave={() => setHoveredExample(null)}
                    >
                      <div className={`absolute top-0 right-0 w-48 h-48 rounded-full bg-gradient-to-br ${example.gradientFrom} ${example.gradientTo} opacity-20 transform translate-x-24 -translate-y-24`} />
                      <div className="relative">
                        <motion.div
                          whileHover="hover"
                          variants={iconVariants}
                          className={`mb-6 inline-flex rounded-xl p-3 cursor-pointer ${example.bgColor} group-hover:shadow-md transition-all duration-300`}
                          onClick={() => handleCopy(promptNum)}
                        >
                          {isHovered ? (
                            isCopied ? (
                              <ClipboardDocumentCheckIcon className={`h-6 w-6 ${example.color}`} />
                            ) : (
                              <ClipboardDocumentIcon className={`h-6 w-6 ${example.color}`} />
                            )
                          ) : (
                            <Icon
                              className={`h-6 w-6 ${example.color}`}
                              aria-hidden="true"
                            />
                          )}
                        </motion.div>
                        <div className="relative">
                          <span className="absolute -left-2 top-0 text-4xl text-gray-300">"</span>
                          <p className="text-lg text-gray-900 font-medium leading-relaxed pl-4 pr-4">
                            {t(`examples.prompts.${promptNum}`)}
                          </p>
                          <span className="absolute -right-2 bottom-0 text-4xl text-gray-300">"</span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {/* Navigation buttons */}
            <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between pointer-events-none">
              <button
                onClick={prevPage}
                className="pointer-events-auto transform -translate-x-4 w-12 h-12 rounded-full bg-white shadow-lg flex items-center justify-center text-gray-600 hover:text-gray-900 transition-all duration-300 hover:shadow-xl hover:scale-110 hover:bg-gradient-to-r hover:from-primary-50 hover:to-secondary-50 group"
                aria-label="Previous page"
              >
                <ChevronLeftIcon className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" />
              </button>
              <button
                onClick={nextPage}
                className="pointer-events-auto transform translate-x-4 w-12 h-12 rounded-full bg-white shadow-lg flex items-center justify-center text-gray-600 hover:text-gray-900 transition-all duration-300 hover:shadow-xl hover:scale-110 hover:bg-gradient-to-r hover:from-primary-50 hover:to-secondary-50 group"
                aria-label="Next page"
              >
                <ChevronRightIcon className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" />
              </button>
            </div>

            {/* Page indicators */}
            <div className="flex justify-center mt-8 gap-2">
              {Array.from({ length: totalPages }).map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentPage(index)}
                  className={`w-2 h-2 rounded-full transition-all duration-300 hover:scale-125 ${
                    currentPage === index 
                      ? 'bg-gradient-to-r from-primary-600 to-secondary-500 w-6' 
                      : 'bg-gray-300 hover:bg-gray-400'
                  }`}
                  aria-label={`Go to page ${index + 1}`}
                />
              ))}
            </div>
          </div>

          <motion.div 
            variants={customTextVariants}
            whileHover="hover"
            className="text-center mt-24 max-w-2xl mx-auto"
          >
            <div className="relative inline-block">
              <div className="absolute inset-0 bg-gradient-to-r from-purple-100 via-indigo-100 to-cyan-100 rounded-lg transform -rotate-1"></div>
              <p className="relative bg-white px-6 py-3 rounded-lg text-xl font-medium text-gray-800 shadow-sm">
                {t('examples.prompts.custom')}
              </p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}; 