import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { createAuthSlice } from './authSlice';
import { createUserSlice } from './userSlice';
import { createPredictionSlice } from './predictionSlice';


export const useStore = create(
  immer((...args) => ({
    ...createAuthSlice(...args),
    ...createUserSlice(...args),
    ...createPredictionSlice(...args),
  }))
);