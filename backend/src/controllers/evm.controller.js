import { ENV } from "../utils/env.js";
import { parseUnits } from 'viem';
import { getEVMService } from "../services/evm.service.js";


let evmServicePromise = null;
const getEVM = async () => {
  if (!evmServicePromise) {
    evmServicePromise = await getEVMService();
  }
  return evmServicePromise;
};

const collateralAddressMap = {
  PAXG: ENV.PAXG_CONTRACT_ADDRESS,
  XAUT: ENV.XAUT_CONTRACT_ADDRESS,
};

const handleError = (res, error, context) => {
  console.error(`Error in evm.controller.${context}:`, error);
  res.status(500).json({
    success: false,
    error: error.message || 'Internal Server Error',
  });
};

export const addCollateralToCDP = async (req, res) => {
  try {
    const { tokenAddress, priceFeedAddress } = req.body;
    if (!tokenAddress || !priceFeedAddress) {
      return res.status(400).json({ success: false, error: 'Missing tokenAddress or priceFeedAddress' });
    }

    const evm = await getEVM();
    const txHash = await evm.writeContract('cdpEngine', 'addCollateralToken', [tokenAddress, priceFeedAddress]);
    res.json({ success: true, txHash });
  } catch (error) {
    console.error('Error adding collateral to CDP:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

export const removeCollateralFromCDP = async (req, res) => {
  try {
    const { tokenAddress } = req.body;
    if (!tokenAddress) {
      return res.status(400).json({ success: false, error: 'Missing tokenAddress' });
    }

    const evm = await getEVM();
    const txHash = await evm.writeContract('cdpEngine', 'removeCollateralToken', [tokenAddress]);
    res.json({ success: true, txHash });
  } catch (error) {
    console.error('Error removing collateral from CDP:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

export const addCollateralToXLend = async (req, res) => {
  try {
    const { tokenAddress } = req.body;
    if (!tokenAddress) {
      return res.status(400).json({ success: false, error: 'Missing tokenAddress' });
    }

    const evm = await getEVM();
    const txHash = await evm.writeContract('xLend', 'setCollateralToken', [tokenAddress, true]);
    res.json({ success: true, txHash });
  } catch (error) {
    console.error('Error adding collateral to xLend:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

export const removeCollateralFromXLend = async (req, res) => {
  try {
    const { tokenAddress } = req.body;
    if (!tokenAddress) {
      return res.status(400).json({ success: false, error: 'Missing tokenAddress' });
    }

    const evm = await getEVM();
    const txHash = await evm.writeContract('xLend', 'setCollateralToken', [tokenAddress, false]);
    res.json({ success: true, txHash });
  } catch (error) {
    console.error('Error removing collateral from xLend:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

export const depositCollateralAndMintXUSD = async (req, res) => {
  try {
    const { collateralType, amountCollateral, amountToMint } = req.body;
    const collateral = collateralAddressMap[collateralType];
    if (!collateral) return res.status(400).json({ success: false, error: 'Invalid collateral type' });
    if (!amountCollateral || !amountToMint) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.depositCollateralAndMintXUSD(collateral, amountCollateral, amountToMint);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'depositCollateralAndMintXUSD');
  }
};

export const redeemCollateralForXUSD = async (req, res) => {
  try {
    const { collateralType, amountCollateral, amountToBurn } = req.body;
    const collateral = collateralAddressMap[collateralType];
    if (!collateral) return res.status(400).json({ success: false, error: 'Invalid collateral type' });
    if (!amountCollateral || !amountToBurn) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.redeemCollateralForXUSD(collateral, amountCollateral, amountToBurn);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'redeemCollateralForXUSD');
  }
};

export const cdpLiquidate = async (req, res) => {
  try {
    const { collateralType, user, debtToCover } = req.body;
    const collateral = collateralAddressMap[collateralType];
    if (!collateral) return res.status(400).json({ success: false, error: 'Invalid collateral type' });
    if (!user || !debtToCover) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.liquidate(collateral, user, debtToCover);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'cdpLiquidate');
  }
};

export const getHealthFactor = async (req, res) => {
  try {
    const { address } = req.params;
    if (!address) return res.status(400).json({ success: false, error: 'Address is required' });

    const evm = await getEVM();
    const healthFactor = await evm.getHealthFactor(address);
    res.status(200).json({ success: true, healthFactor });
  } catch (error) {
    handleError(res, error, 'getHealthFactor');
  }
};

export const xLendRequest = async (req, res) => {
  try {
    const { collateralType, collateralAmount, minimumDuration } = req.body;
    const collateral = collateralAddressMap[collateralType];
    if (!collateral) return res.status(400).json({ success: false, error: 'Invalid collateral type' });
    if (!collateralAmount || !minimumDuration) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.xLendRequest(collateral, collateralAmount, minimumDuration);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendRequest');
  }
};

export const xLendCancelRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!requestId) return res.status(400).json({ success: false, error: 'requestId is required' });

    const evm = await getEVM();
    const txHash = await evm.xLendCancelRequest(requestId);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendCancelRequest');
  }
};

export const xLendOffer = async (req, res) => {
  try {
    const { requestId, loanAmount, rate } = req.body;
    if (!requestId || !loanAmount || !rate) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.xLendOffer(requestId, loanAmount, rate);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendOffer');
  }
};

export const xLendCancelOffer = async (req, res) => {
  try {
    const { offerId } = req.params;
    if (!offerId) return res.status(400).json({ success: false, error: 'offerId is required' });

    const evm = await getEVM();
    const txHash = await evm.xLendCancelOffer(offerId);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendCancelOffer');
  }
};

export const xLendAccept = async (req, res) => {
  try {
    const { offerId } = req.params;
    if (!offerId) return res.status(400).json({ success: false, error: 'offerId is required' });

    const evm = await getEVM();
    const txHash = await evm.xLendAccept(offerId);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendAccept');
  }
};

export const xLendCall = async (req, res) => {
  try {
    const { loanId } = req.params;
    if (!loanId) return res.status(400).json({ success: false, error: 'loanId is required' });

    const evm = await getEVM();
    const txHash = await evm.xLendCall(loanId);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendCall');
  }
};

export const xLendRepay = async (req, res) => {
  try {
    const { loanId } = req.params;
    const { repayTimestamp } = req.body;
    if (!loanId || !repayTimestamp) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.xLendRepay(loanId, repayTimestamp);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendRepay');
  }
};

export const xLendTransfer = async (req, res) => {
  try {
    const { loanId } = req.params;
    const { newRate } = req.body;
    if (!loanId || !newRate) return res.status(400).json({ success: false, error: 'Missing required fields' });

    const evm = await getEVM();
    const txHash = await evm.xLendTransfer(loanId, newRate);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendTransfer');
  }
};

export const xLendReclaim = async (req, res) => {
  try {
    const { loanId } = req.params;
    if (!loanId) return res.status(400).json({ success: false, error: 'loanId is required' });

    const evm = await getEVM();
    const txHash = await evm.xLendReclaim(loanId);
    res.status(200).json({ success: true, txHash });
  } catch (error) {
    handleError(res, error, 'xLendReclaim');
  }
};

export const xLendGetLoan = async (req, res) => {
  try {
    const { loanId } = req.query;
    if (!loanId) return res.status(400).json({ success: false, error: 'loanId is required' });

    const evm = await getEVM();
    const loan = await evm.xLendGetLoan(loanId);
    res.status(200).json({ success: true, loan });
  } catch (error) {
    handleError(res, error, 'xLendGetLoan');
  }
};

export const xLendGetAmountOwed = async (req, res) => {
  try {
    const { loanId, paybackTime } = req.params;
    if (!loanId || !paybackTime) return res.status(400).json({ success: false, error: 'loanId and paybackTime are required' });

    const evm = await getEVM();
    const amount = await evm.xLendGetAmountOwed(loanId, paybackTime);
    res.status(200).json({ success: true, amount });
  } catch (error) {
    handleError(res, error, 'xLendGetAmountOwed');
  }
};

export const xLendGetOffer = async (req, res) => {
  try {
    const { offerId } = req.params;
    if (!offerId) return res.status(400).json({ success: false, error: 'offerId is required' });

    const evm = await getEVM();
    const offer = await evm.xLendGetOffer(offerId);
    res.status(200).json({ success: true, offer });
  } catch (error) {
    handleError(res, error, 'xLendGetOffer');
  }
};