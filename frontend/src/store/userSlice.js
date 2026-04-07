export const createUserSlice = (set, get) => {
  const initialState = {
    balance: '0',
    transactions: [],
  };
  return {
    ...initialState,
    setBalance: (balance) => set({ balance }),
    setTransactions: (transactions) => set({ transactions}),
    resetUserData: () => set({ balance: '0', }),
  };
};