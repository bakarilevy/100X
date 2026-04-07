import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { platformName, sidebarLinks } from '@/lib/constants';
import { Button } from 'reend-components';

const Navigation = () => {
  const location = useLocation();
  const pathname = location.pathname;
  const [isOpen, setIsOpen] = useState(false);

  const closeDrawer = () => setIsOpen(false);

  return (
    <>
      {/* Menu button */}
      <Button
        onClick={() => setIsOpen(true)}
        className="p-2 bg-white dark:bg-black border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors text-gray-700 dark:text-gray-300"
        aria-label="Open menu"
      >
        <Menu size={24} />
      </Button>

      {/* Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 dark:bg-black/70 z-40 transition-opacity"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}

      {/* Drawer */}
      <div
        className={cn(
          "fixed top-0 left-0 h-full w-64 bg-white dark:bg-black border-r border-gray-200 dark:border-gray-800 shadow-lg z-50 transform transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
            <Link to="/" onClick={closeDrawer} className="flex items-center gap-1">
              <h1 className="text-2xl font-ibm-plex-serif font-bold text-black dark:text-white">
                {platformName}
              </h1>
            </Link>
            <Button
              onClick={closeDrawer}
              className="p-1 bg-white dark:bg-black border border-gray-200 dark:border-gray-800 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors text-gray-700 dark:text-gray-300"
              aria-label="Close menu"
            >
              <X size={20} />
            </Button>
          </div>

          {/* Navigation links */}
          <nav className="flex-1 overflow-y-auto py-6">
            {sidebarLinks.map((item) => {
              const isActive =
                pathname === item.route || pathname.startsWith(`${item.route}/`);
              return (
                <Link
                  key={item.route}
                  to={item.route}
                  onClick={closeDrawer}
                  className={cn(
                    "block w-full px-4 py-3 text-base font-semibold transition-colors text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-black dark:hover:text-white",
                    isActive && "bg-gray-100 dark:bg-gray-800 text-black dark:text-white"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
};

export default Navigation;