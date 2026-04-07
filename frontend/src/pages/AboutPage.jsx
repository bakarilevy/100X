import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useState } from 'react';
import { ChevronDown, Coins, HandCoins, LineChart } from 'lucide-react';
import { Button } from 'reend-components';
import { faqs, platformName } from '@/lib/constants';
import { useNavigate } from 'react-router-dom';

export default function AboutPage() {
  const navigate = useNavigate();
  const [openFaqs, setOpenFaqs] = useState({});

  const toggleFaq = (categoryIdx, qIdx) => {
    setOpenFaqs(prev => ({
      ...prev,
      [`${categoryIdx}-${qIdx}`]: !prev[`${categoryIdx}-${qIdx}`],
    }));
  };

  // Refs for GSAP animations
  const containerRef = useRef(null);
  const titleRef = useRef(null);
  const subtitleRef = useRef(null);
  const cardsRef = useRef([]);
  const ctaRef = useRef(null);
  const faqTitleRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(
        [
          titleRef.current,
          subtitleRef.current,
          ...cardsRef.current,
          ctaRef.current,
          faqTitleRef.current,
        ],
        { opacity: 0, y: 30 }
      );

      const tl = gsap.timeline({ defaults: { duration: 0.8, ease: 'power3.out' } });

      tl.to(titleRef.current, { opacity: 1, y: 0 })
        .to(subtitleRef.current, { opacity: 1, y: 0 }, '-=0.4')
        .to(cardsRef.current, { opacity: 1, y: 0, stagger: 0.15 }, '-=0.2')
        .to(ctaRef.current, { opacity: 1, y: 0 }, '-=0.2')
        .to(faqTitleRef.current, { opacity: 1, y: 0 }, '-=0.2');
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={containerRef} className="min-h-screen bg-white dark:bg-black">
      {/* Hero */}
      <section className="py-20 px-4 text-center border-b border-gray-200 dark:border-gray-800">
        <div className="container max-w-4xl mx-auto">
          <h1
            ref={titleRef}
            className="text-5xl font-bold mb-4 text-black dark:text-white"
          >
            The {platformName} Ecosystem
          </h1>
          <p
            ref={subtitleRef}
            className="text-xl text-gray-600 dark:text-gray-400"
          >
            Three powerful DeFi primitives, one unified platform — all powered by xUSD.
          </p>
        </div>
      </section>

      {/* Product cards */}
      <section className="py-16 px-4">
        <div className="container max-w-6xl mx-auto grid gap-8 md:grid-cols-3">
          {/* xUSD Card */}
          <div
            ref={el => cardsRef.current[0] = el}
            className="group border border-gray-200 dark:border-gray-800 bg-white dark:bg-black rounded-xl p-6 shadow-sm hover:shadow-xl hover:scale-105 transition-all duration-300"
          >
            <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900 w-fit mb-4">
              <Coins className="h-6 w-6 text-gray-700 dark:text-gray-300" />
            </div>
            <h2 className="text-2xl font-bold mb-2 text-black dark:text-white">xUSD Stablecoin</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              A robust, over-collateralized stablecoin backed by gold-token reserves.
            </p>
            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Mint by depositing gold collateral
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Always over-collateralized (≥125%)
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Fully redeemable for collateral
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Gold stability with dollar flexibility
              </li>
            </ul>
          </div>

          {/* xLend Card */}
          <div
            ref={el => cardsRef.current[1] = el}
            className="group border border-gray-200 dark:border-gray-800 bg-white dark:bg-black rounded-xl p-6 shadow-sm hover:shadow-xl hover:scale-105 transition-all duration-300"
          >
            <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900 w-fit mb-4">
              <HandCoins className="h-6 w-6 text-gray-700 dark:text-gray-300" />
            </div>
            <h2 className="text-2xl font-bold mb-2 text-black dark:text-white">xLend P2P Lending</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Peer-to-peer lending with flexible terms and a built-in Dutch auction for defaults.
            </p>
            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Borrow xUSD against gold collateral
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Lenders set their own interest rates
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Automated liquidation and loan transfer
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Transparent and non-custodial
              </li>
            </ul>
          </div>

          {/* xMarkets Card */}
          <div
            ref={el => cardsRef.current[2] = el}
            className="group border border-gray-200 dark:border-gray-800 bg-white dark:bg-black rounded-xl p-6 shadow-sm hover:shadow-xl hover:scale-105 transition-all duration-300"
          >
            <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900 w-fit mb-4">
              <LineChart className="h-6 w-6 text-gray-700 dark:text-gray-300" />
            </div>
            <h2 className="text-2xl font-bold mb-2 text-black dark:text-white">xMarkets</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Binary prediction markets on any topic with deep liquidity.
            </p>
            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Trade on real-world events
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Prices reflect true probabilities
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                LMSR ensures continuous liquidity
              </li>
              <li className="flex items-start gap-2">
                <span className="text-black dark:text-white">•</span>
                Low fees (0.3% per trade)
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section ref={ctaRef} className="py-16 px-4 text-center border-t border-gray-200 dark:border-gray-800">
        <Button
          size="lg"
          className="px-8 py-6 text-lg bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 shadow-lg hover:shadow-xl transition-all"
          onClick={() => navigate('/markets')}
        >
          Start Trading on xMarkets
        </Button>
        <p className="mt-4 text-gray-600 dark:text-gray-400">
          Explore all three products - all you need is a wallet and some xUSD.
        </p>
      </section>

      {/* FAQ */}
      <section className="py-16 px-4 bg-gray-50 dark:bg-gray-900/30">
        <div className="container max-w-3xl mx-auto">
          <h2
            ref={faqTitleRef}
            className="text-3xl font-bold text-center mb-10 text-black dark:text-white"
          >
            Frequently Asked Questions
          </h2>
          <div className="space-y-6">
            {faqs.map((category, catIdx) => (
              <div key={catIdx} className="space-y-3">
                <h3 className="text-xl font-semibold text-black dark:text-white">
                  {category.category}
                </h3>
                <div className="space-y-2">
                  {category.questions.map((faq, qIdx) => {
                    const key = `${catIdx}-${qIdx}`;
                    const isOpen = openFaqs[key];
                    return (
                      <div
                        key={qIdx}
                        className="border border-gray-200 dark:border-gray-800 rounded-lg bg-white dark:bg-black overflow-hidden"
                      >
                        <Button
                          onClick={() => toggleFaq(catIdx, qIdx)}
                          className="w-full flex justify-between items-center p-4 text-left font-medium text-black dark:text-white hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                        >
                          <span>{faq.q}</span>
                          <ChevronDown
                            className={`h-5 w-5 text-gray-500 dark:text-gray-400 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </Button>
                        {isOpen && (
                          <div className="px-4 pb-4 text-gray-600 dark:text-gray-400 border-t border-gray-200 dark:border-gray-800 pt-3">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}