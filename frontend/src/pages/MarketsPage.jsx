import React, { useEffect, useState, useCallback } from 'react';
import { MarketsList } from '@/components/prediction/MarketList';
import { Button, Card, CardBody, CardHeader, CardTitle } from 'reend-components';
import { api } from '@/lib/api';
import { useStore } from '@/store';
import { useDebounce } from '@/hooks/useDebounce';

const PAGE_SIZE = 9;

function MarketsPage() {
  const { markets, setMarkets } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const debouncedSearch = useDebounce(searchTerm, 500);

  const fetchMarkets = useCallback(
    async (search = '', pageNum = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search) params.append('search', search);
        params.append('page', pageNum);
        params.append('limit', PAGE_SIZE);
        const endpoint = `/prediction/markets?${params.toString()}`;
        const response = await api.get(endpoint);
        setMarkets(response.markets || []);
        setTotalPages(Math.ceil(response.total / PAGE_SIZE));
      } catch (error) {
        console.error('Failed to fetch markets:', error);
      } finally {
        setLoading(false);
      }
    },
    [setMarkets]
  );

  // Effect for search term changes
  useEffect(() => {
    setPage(1); 
  }, [debouncedSearch]);

  useEffect(() => {
    fetchMarkets(debouncedSearch, 1);
  }, [debouncedSearch, fetchMarkets]);

  const handlePageChange = (newPage) => {
    setPage(newPage);
    fetchMarkets(debouncedSearch, newPage);
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-6xl">
      {/* Header */}
      <header className="mb-8 text-center">
        <h1 className="text-4xl font-bold mb-2 text-black dark:text-white">xMarkets</h1>
        <p className="text-gray-600 dark:text-gray-400 text-lg">
          Trade on the outcome of future events
        </p>
      </header>

      {/* Search Bar */}
      <div className="mb-8 flex justify-center">
        <div className="relative w-full max-w-md">
          <input
            type="text"
            placeholder="Search markets by title, description or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-black px-4 py-2.5 pl-10 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 focus:border-gray-500 dark:focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-500 dark:focus:ring-gray-400 transition-colors"
          />
          <svg
            className="absolute left-3 top-2.5 h-5 w-5 text-gray-400 dark:text-gray-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          {loading && (
            <div className="absolute right-3 top-2.5">
              <div className="h-5 w-5 border-2 border-gray-400 dark:border-gray-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>
      </div>

      {/* Markets Grid */}
      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-black shadow-sm">
        <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
          <CardTitle className="text-black dark:text-white">
            Active Markets {searchTerm && `(search results: ${markets?.length})`}
          </CardTitle>
        </CardHeader>
        <CardBody className="pt-3">
          <MarketsList markets={markets} />
          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="flex justify-center mt-6 space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(page - 1)}
                disabled={page === 1 || loading}
              >
                Previous
              </Button>
              <span className="px-4 py-2 text-sm">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(page + 1)}
                disabled={page === totalPages || loading}
              >
                Next
              </Button>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

export default MarketsPage;