import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';
import { Coins, HandCoins, LineChart, ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export default function HeroSection() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const titleRef = useRef(null);
  const subtitleRef = useRef(null);
  const card1Ref = useRef(null);
  const card2Ref = useRef(null);
  const card3Ref = useRef(null);
  const ctaRef = useRef(null);
  const statsRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(
        [
          titleRef.current,
          subtitleRef.current,
          card1Ref.current,
          card2Ref.current,
          card3Ref.current,
          statsRef.current,
          ctaRef.current,
        ],
        { opacity: 0, y: 30 }
      );

      const tl = gsap.timeline({ defaults: { duration: 0.8, ease: 'power3.out' } });

      tl.to(titleRef.current, { opacity: 1, y: 0 })
        .to(subtitleRef.current, { opacity: 1, y: 0 }, '-=0.4')
        .to([card1Ref.current, card2Ref.current, card3Ref.current], {
          opacity: 1,
          y: 0,
          stagger: 0.15,
        }, '-=0.2')
        .to(statsRef.current, { opacity: 1, y: 0 }, '-=0.2')
        .to(ctaRef.current, { opacity: 1, y: 0 }, '-=0.2');
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative min-h-screen flex items-center justify-center px-4 py-20 overflow-hidden bg-white dark:bg-black"
    >
      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0001_1px,transparent_1px),linear-gradient(to_bottom,#0001_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,#fff1_1px,transparent_1px),linear-gradient(to_bottom,#fff1_1px,transparent_1px)] bg-size-[40px_40px] mask-[radial-gradient(ellipse_80%_50%_at_50%_0%,#000,transparent)]" />

      <div className="container max-w-7xl mx-auto text-center relative z-10">
        {/* Main heading – pure black/white */}
        <h1
          ref={titleRef}
          className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 text-black dark:text-white"
        >
          100X&nbsp;
          <span className="text-gray-600 dark:text-gray-400">
            The Future of Decentralized Finance
          </span>
        </h1>

        <p
          ref={subtitleRef}
          className="text-xl md:text-2xl text-gray-600 dark:text-gray-400 mb-16 max-w-3xl mx-auto"
        >
          One ecosystem for stablecoins, lending, and prediction markets — all powered by xUSD.
        </p>

        {/* Feature cards – monochrome */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          {/* xUSD Card */}
          <div ref={card1Ref}>
            <Card className="group h-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-black hover:scale-105 transition-all duration-300 hover:shadow-xl hover:shadow-gray-400/20 dark:hover:shadow-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-2xl">
                  <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900">
                    <Coins className="h-6 w-6 text-gray-700 dark:text-gray-300" />
                  </div>
                  xUSD
                </CardTitle>
              </CardHeader>
              <CardBody>
                <p className="text-gray-600 dark:text-gray-400">
                  A robust, overcollateralized stablecoin backed by gold‑token reserves. Mint, burn,
                  and trade with confidence.
                </p>
              </CardBody>
            </Card>
          </div>

          {/* xLend Card */}
          <div ref={card2Ref}>
            <Card className="group h-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-black hover:scale-105 transition-all duration-300 hover:shadow-xl hover:shadow-gray-400/20 dark:hover:shadow-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-2xl">
                  <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900">
                    <HandCoins className="h-6 w-6 text-gray-700 dark:text-gray-300" />
                  </div>
                  xLend
                </CardTitle>
              </CardHeader>
              <CardBody>
                <p className="text-gray-600 dark:text-gray-400">
                  Peer-to-peer lending using xUSD and gold-token collateral. Borrow or lend with
                  flexible terms, turning your gold into working capital.
                </p>
              </CardBody>
            </Card>
          </div>

          {/* xMarkets Card */}
          <div ref={card3Ref}>
            <Card className="group h-full border border-gray-200 dark:border-gray-800 bg-white dark:bg-black hover:scale-105 transition-all duration-300 hover:shadow-xl hover:shadow-gray-400/20 dark:hover:shadow-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-2xl">
                  <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-900">
                    <LineChart className="h-6 w-6 text-gray-700 dark:text-gray-300" />
                  </div>
                  xMarkets
                </CardTitle>
              </CardHeader>
              <CardBody>
                <p className="text-gray-600 dark:text-gray-400">
                  Trade the outcome of real-world events with deep liquidity on prediction markets
                  covering virtually any topic.
                </p>
              </CardBody>
            </Card>
          </div>
        </div>

        {/* Stats row */}
        {/* <div
          ref={statsRef}
          className="flex flex-wrap justify-center gap-8 md:gap-16 mb-12 text-gray-600 dark:text-gray-400"
        >
          <div className="text-center">
            <div className="text-3xl font-bold text-black dark:text-white">$50M+</div>
            <div className="text-sm uppercase tracking-wider">Total Value Locked</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-black dark:text-white">100K+</div>
            <div className="text-sm uppercase tracking-wider">Active Users</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-black dark:text-white">12</div>
            <div className="text-sm uppercase tracking-wider">Markets Created</div>
          </div>
        </div> */}

        {/* CTA – black & white button */}
        <div ref={ctaRef}>
          <Button
            size="lg"
            className="group px-8 py-6 text-lg bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 shadow-lg hover:shadow-xl transition-all"
            onClick={() => navigate('/about')}
          >
            Learn More
            <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>
      </div>
    </section>
  );
}