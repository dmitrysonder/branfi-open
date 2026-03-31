import { useTranslation } from "react-i18next";
import { CheckCircleIcon } from "@heroicons/react/24/solid";
import {
  ArrowPathIcon,
  UsersIcon,
  CodeBracketIcon,
  ChartBarIcon,
  CurrencyDollarIcon,
  RssIcon,
  GlobeAltIcon,
  ChatBubbleLeftRightIcon,
  AtSymbolIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { motion } from "framer-motion";
import { useInView } from "react-intersection-observer";
import type { ForwardRefExoticComponent, SVGProps, RefAttributes } from "react";

type HeroIcon = ForwardRefExoticComponent<
  Omit<SVGProps<SVGSVGElement>, "ref"> & {
    title?: string | undefined;
    titleId?: string | undefined;
  } & RefAttributes<SVGSVGElement>
>;

const featureIcons: Record<string, HeroIcon> = {
  streams: ArrowPathIcon,
  sources: UsersIcon,
  rss: RssIcon,
  rsshub: GlobeAltIcon,
  github: CodeBracketIcon,
  reddit: ChatBubbleLeftRightIcon,
  twitter: AtSymbolIcon,
  analysis: ChartBarIcon,
  web_search: MagnifyingGlassIcon,
  price: CurrencyDollarIcon,
};

const Comparison = () => {
  const { t } = useTranslation();
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.1,
  });

  const features = [
    "streams",
    "sources",
    "rss",
    "rsshub",
    "github",
    "reddit",
    "twitter",
    "analysis",
    "web_search",
    "price",
  ];

  const sourceSubFeatures = [
    "rss",
    "rsshub",
    "github",
    "reddit",
    "twitter",
    "web_search",
  ];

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
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <section
      className="py-16 pb-32 bg-section-gradient from-page-bg via-white to-page-bg"
      ref={ref}
    >
      <div className="container mx-auto px-4">
        <motion.div
          initial="hidden"
          animate={inView ? "visible" : "hidden"}
          variants={containerVariants}
        >
          <motion.div variants={itemVariants} className="text-center mb-16">
            <h2 className="font-display text-4xl sm:text-5xl font-bold mb-4 bg-gradient-text text-transparent bg-clip-text">
              {t("comparison.title")}
            </h2>
          </motion.div>

          <motion.div variants={itemVariants} className="max-w-4xl mx-auto">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="py-4 px-6 text-left w-1/3"></th>
                    <th className="py-4 px-6 text-center w-1/3">
                      <div className="rounded-xl bg-gradient-to-br from-gray-50 to-gray-100 p-4 shadow-sm">
                        <span className="text-xl font-display font-semibold text-gray-700">
                          Free
                        </span>
                      </div>
                    </th>
                    <th className="py-4 px-6 text-center w-1/3">
                      <div className="relative rounded-xl bg-gradient-to-br from-primary-50 to-secondary-50 p-4 shadow-xl border border-primary-100 overflow-hidden">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-secondary-200/30 via-transparent to-transparent"></div>
                        <span className="relative text-xl font-display font-semibold bg-gradient-to-r from-primary-600 to-secondary-600 text-transparent bg-clip-text">
                          Premium 🚀
                        </span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {features.map((feature) => {
                    const Icon = featureIcons[feature];
                    const isSubFeature = sourceSubFeatures.includes(feature);

                    return (
                      <motion.tr
                        key={feature}
                        className={`border-b border-gray-100 group hover:bg-gray-50/50 transition-colors duration-300 ${
                          isSubFeature ? "border-gray-50" : ""
                        }`}
                        variants={itemVariants}
                      >
                        <td
                          className={`${
                            isSubFeature ? "py-3 px-6 pl-12" : "py-6 px-6"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`${
                                isSubFeature ? "p-1.5" : "p-2"
                              } rounded-lg bg-gray-100 group-hover:bg-white transition-colors duration-300`}
                            >
                              <Icon
                                className={`${
                                  isSubFeature ? "h-4 w-4" : "h-5 w-5"
                                } text-gray-600`}
                              />
                            </div>
                            <span
                              className={`${
                                isSubFeature
                                  ? "font-normal text-sm text-gray-700"
                                  : "font-medium text-gray-900"
                              }`}
                            >
                              {t(`comparison.features.${feature}.name`)}
                            </span>
                          </div>
                        </td>
                        <td
                          className={`${
                            isSubFeature ? "py-3 px-6" : "py-6 px-6"
                          } text-center`}
                        >
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            className="flex justify-center"
                          >
                            {t(`comparison.features.${feature}.free`) ===
                            "✅" ? (
                              <CheckCircleIcon
                                className={`${
                                  isSubFeature ? "h-5 w-5" : "h-6 w-6"
                                } text-primary-500`}
                              />
                            ) : (
                              <span
                                className={`text-gray-600 font-medium ${
                                  isSubFeature ? "text-sm" : ""
                                }`}
                              >
                                {t(`comparison.features.${feature}.free`)}
                              </span>
                            )}
                          </motion.div>
                        </td>
                        <td
                          className={`${
                            isSubFeature ? "py-3 px-6" : "py-6 px-6"
                          } text-center`}
                        >
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            className="flex justify-center"
                          >
                            {t(`comparison.features.${feature}.premium`) ===
                            "✅" ? (
                              <CheckCircleIcon
                                className={`${
                                  isSubFeature ? "h-5 w-5" : "h-6 w-6"
                                } text-primary-500`}
                              />
                            ) : (
                              <span
                                className={`bg-gradient-to-r from-primary-600 to-secondary-600 text-transparent bg-clip-text font-semibold ${
                                  t(
                                    `comparison.features.${feature}.premium`
                                  ) === "∞"
                                    ? "text-2xl"
                                    : ""
                                } ${isSubFeature ? "text-sm" : ""}`}
                              >
                                {t(`comparison.features.${feature}.premium`)}
                              </span>
                            )}
                          </motion.div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <motion.div variants={itemVariants} className="mt-12 text-center">
              <a
                href="https://t.me/BranFi_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="button-primary"
              >
                {t("hero.cta")}
              </a>
              <p className="mt-4 text-lg text-gray-600">
                {t(
                  "comparison.trial",
                  "🎁 Get 7 days of Premium features for free"
                )}
              </p>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default Comparison;
