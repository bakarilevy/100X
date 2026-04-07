export const platformName = "100X";

export const sidebarLinks = [
  {
    route: "/",
    label: "Home",
  },
  {
    route: "/stablecoin",
    label: "xUSD",
  },
  {
    route: "/lending",
    label: "xLend",
  },
  {
    route: "/markets",
    label: "xMarkets",
  },
  {
    route: "/account",
    label: "Account",
  },
  {
    route: "/about",
    label: "About",
  },
];

export const faqs = [
  {
    category: 'xUSD Stablecoin',
    questions: [
      {
        q: 'What is xUSD and how does it maintain its peg?',
        a: 'xUSD is an over-collateralized stablecoin backed by gold tokens (e.g. PAXG, XAUt). Users deposit collateral into the protocol vault to mint xUSD. The system ensures that every xUSD is backed by at least 125% collateral value, at anytime users can burn their xUSD and redeem their collateral.',
      },
      {
        q: 'How can I mint xUSD?',
        a: 'Connect your wallet, deposit PAXG or XAUt as collateral and specify the amount of xUSD you wish to mint. You can also call the smart contracts directly on the blockchain.',
      },
      {
        q: 'What happens if my collateral value drops?',
        a: 'If your health factor falls below 1 (e.g., collateral value less than 125% of minted xUSD), your position becomes eligible for liquidation. Liquidators can repay part of your debt and claim your collateral at a discount. You can always add more collateral or repay xUSD to improve your health factor.',
      },
    ],
  },
  {
    category: 'xLend - Peer-to-Peer Lending',
    questions: [
      {
        q: 'How does xLend work?',
        a: 'Borrowers create a loan request, depositing gold tokens as collateral. Lenders can then offer xUSD loans with an interest rate. Once a loan is accepted, the xUSD is transferred to the borrower, and the collateral is locked. The borrower repays the principal + interest to reclaim their collateral. If the borrower defaults (does not repay after the loan duration), the lender can start a Dutch auction to sell the loan to another lender, or eventually claim the collateral.',
      },
      {
        q: 'What interest rates can I expect?',
        a: 'Interest rates are set by lenders when they make an offer. Interest accrued over the loan duration is calculated at a per second rate. Rates are negotiated directly between borrower and lender.',
      },
      {
        q: "What happens if the borrower doesn't repay?",
        a: 'After the minimum duration, the lender can “call” the loan, starting a 24-hour Dutch auction where the interest rate decreases linearly. If another lender takes over the loan at a lower rate, they pay the original lender the owed amount. If no one takes it, the lender can reclaim the collateral after the auction ends.',
      },
    ],
  },
  {
    category: 'xMarkets - Prediction Markets',
    questions: [
      {
        q: 'What are binary prediction markets?',
        a: "Binary prediction markets allow you to trade on the outcome of a yes/no event (e.g., “Will it rain tomorrow?”). Shares pay out 1 xUSD if depending on the event outcome, and 0 otherwise, are can be traded while the event market is active. The price of a share reflects the market's estimated probability of that outcome.",
      },
      {
        q: 'How are prices determined?',
        a: 'xMarkets uses the Logarithmic Market Scoring Rule (LMSR) - a well-known automated market maker algorithm. It ensures that prices always sum to 1 and that liquidity adjusts automatically based on the amount of shares outstanding.',
      },
      {
        q: 'How do I trade?',
        a: 'Simply select a market, choose an outcome you think will happen (YES/NO), enter the quantity of shares you wish to buy or sell, and confirm the transaction. Your shares will be reflected in your position immediately, and you can see the real-time price adjustments based on market activity.',
      },
      {
        q: 'What happens when a market resolves?',
        a: 'On outcome resolution winning positions are automatically eligible for payout (1 xUSD per share). You can then claim your winnings, which are reflected by your internal balance.',
      },
    ],
  },
];
