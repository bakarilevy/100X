import { useAccount, useReadContract, useReadContracts } from 'wagmi';
import { formatUnits } from 'viem';
import { xLendABI } from '@/lib/abi';
import { ENV } from '@/lib/env';

const XLEND_ADDRESS = ENV.VITE_XLEND_ADDRESS;
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const SECONDS_PER_YEAR = 31536000n;
const INTEREST_ONE = 10n ** 18n;

export function useXLendData() {
  const { address } = useAccount();

  // ---------- Get next IDs (range for scanning) ----------
  const { data: nextRequestId, refetch: refetchNextRequestId } = useReadContract({
    address: XLEND_ADDRESS,
    abi: xLendABI,
    functionName: 'nextRequestId',
    watch: true,
  });

  const { data: nextOfferId, refetch: refetchNextOfferId } = useReadContract({
    address: XLEND_ADDRESS,
    abi: xLendABI,
    functionName: 'nextOfferId',
    watch: true,
  });

  const { data: nextLoanId, refetch: refetchNextLoanId } = useReadContract({
    address: XLEND_ADDRESS,
    abi: xLendABI,
    functionName: 'nextLoanId',
    watch: true,
  });

  // ---------- Helper to generate array of IDs ----------
  const generateIdArray = (nextId) => {
    if (!nextId) return [];
    // nextId is the next index to be used, so current max ID is nextId - 1
    const max = Number(nextId) - 1;
    if (max < 0) return [];
    return Array.from({ length: max + 1 }, (_, i) => BigInt(i));
  };

  const requestIds = generateIdArray(nextRequestId);
  const offerIds = generateIdArray(nextOfferId);
  const loanIds = generateIdArray(nextLoanId);
  
  // ---------- Fetch all requests ----------
  const { data: requestsData, refetch: refetchRequests } = useReadContracts({
    contracts: requestIds.map((id) => ({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'requests',
      args: [id],
    })),
    query: {
      enabled: requestIds.length > 0,
    },
  });

  // ---------- Fetch all offers ----------
  const { data: offersData, refetch: refetchOffers } = useReadContracts({
    contracts: offerIds.map((id) => ({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'offers',
      args: [id],
    })),
    query: {
      enabled: offerIds.length > 0,
    },
  });

  // ---------- Fetch active requests ----------
  const allActiveRequests = requestsData
    ?.map((result, index) => {
      if (result.status === 'success') {
        const [borrower, collateralToken, collateralAmount, minimumDuration] = result.result;
        if (borrower.toLowerCase() !== ZERO_ADDRESS) {
          return {
            id: index,
            borrower,
            collateralToken,
            collateralAmount: formatUnits(collateralAmount, 18),
            minimumDuration: Number(minimumDuration),
          };
        }
      }
      return null;
    })
    .filter(Boolean);

  // ---------- Fetch all loans ----------
  const { data: loansData, refetch: refetchLoans } = useReadContracts({
    contracts: loanIds.map((id) => ({
      address: XLEND_ADDRESS,
      abi: xLendABI,
      functionName: 'loans',
      args: [id],
    })),
    query: {
      enabled: loanIds.length > 0,
    },
  });

  // ---------- Process requests ----------
  const allRequests = [];
  const userRequests = [];

  requestsData?.forEach((result, index) => {
    if (result.status === 'success') {
      const [borrower, collateralToken, collateralAmount, minimumDuration] = result.result;
      const request = {
        id: index,
        borrower,
        collateralToken,
        collateralAmount: formatUnits(collateralAmount, 18),
        minimumDuration: Number(minimumDuration),
      };
      allRequests.push(request);
      if (borrower.toLowerCase() === address?.toLowerCase()) {
        userRequests.push(request);
      }
    }
  });

  // ---------- Process offers ----------
  const offersByRequest = {};

  offersData?.forEach((result, index) => {
    if (result.status === 'success') {
      const [requestId, lender, loanAmount, rate] = result.result;
      const offer = {
        id: index,
        requestId: Number(requestId),
        lender,
        loanAmount: formatUnits(loanAmount, 18),
        rate: (Number(rate) / 1e18).toFixed(6), // raw per-second rate
        apr: ((Number(rate) - 1e18) * 100 * Number(SECONDS_PER_YEAR) / 1e18).toFixed(2), // APR % 
      };
      if (!offersByRequest[requestId]) offersByRequest[requestId] = [];
      offersByRequest[requestId].push(offer);
    }
  });

  // ---------- Process loans ----------
  const allLoans = [];
  const userLoansAsBorrower = [];
  const userLoansAsLender = [];

  loansData?.forEach((result, index) => {
    if (result.status === 'success') {
      const [borrower, lender, collateralToken, collateralAmount, loanAmount, rate, startTime, minimumDuration, callTime] = result.result;
      const loan = {
        id: index,
        borrower,
        lender,
        collateralToken,
        collateralAmount: formatUnits(collateralAmount, 18),
        loanAmount: formatUnits(loanAmount, 18),
        rate: (Number(rate) / 1e18).toFixed(6),
        apr: ((Number(rate) - 1e18) * 100 * Number(SECONDS_PER_YEAR) / 1e18).toFixed(2),
        startTime: Number(startTime),
        minimumDuration: Number(minimumDuration),
        callTime: Number(callTime),
        isActive: borrower !== ZERO_ADDRESS, // loan is active if borrower is not zero (not cancelled)
      };
      allLoans.push(loan);
      if (borrower.toLowerCase() === address?.toLowerCase()) {
        userLoansAsBorrower.push(loan);
      }
      if (lender.toLowerCase() === address?.toLowerCase()) {
        userLoansAsLender.push(loan);
      }
    }
  });

  // ---------- Individual getters (by ID) ----------
  const getRequestById = (id) => allRequests.find(r => r.id === id);
  const getOfferById = (id) => {
    for (const offers of Object.values(offersByRequest)) {
      const offer = offers.find(o => o.id === id);
      if (offer) return offer;
    }
    return null;
  };
  const getLoanById = (id) => allLoans.find(l => l.id === id);

  // ---------- Refetch all ----------
  const refetchAll = () => {
    refetchNextRequestId();
    refetchNextOfferId();
    refetchNextLoanId();
    refetchRequests();
    refetchOffers();
    refetchLoans();
  };

  return {
    // All data
    allRequests,
    allLoans,
    offersByRequest,
    allActiveRequests,
    // User-specific
    userRequests,
    userLoansAsBorrower,
    userLoansAsLender,
    // Next IDs
    nextRequestId,
    nextOfferId,
    nextLoanId,
    // Getters
    getRequestById,
    getOfferById,
    getLoanById,
    // Refetch
    refetchAll,
  };
}