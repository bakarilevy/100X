import React from 'react';
import { Link } from 'react-router-dom';
import ConnectWalletButton from './ConnectWalletButton';
import { platformName } from '@/lib/constants';
import Navigation from './Navigation';

const Header = () => {
  return (
    <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-black">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        {/* Left section */}
        <div className="flex items-center gap-4">
          <Navigation />
          <Link
            to="/"
            className="text-xl font-bold text-black dark:text-white hover:text-gray-600 dark:hover:text-gray-400 transition-colors"
          >
            {platformName}
          </Link>
        </div>

        {/* Right section */}
        <div className="flex items-center gap-4">
          <ConnectWalletButton />
        </div>
      </div>
    </header>
  );
};

export default Header;