import { create } from 'zustand';
import { persist } from 'zustand/middleware';


export const createAuthSlice = persist(
    (set) => ({
      user: null,
      userId: null,
      token: null,
      isAuthenticated: false,
      setAuth: (user, token) => set({ user, token, userId: user.id, isAuthenticated: true }),
      setUserId: (user) => set({ userId: user.id }),
      logout: () => set({ user: null, token: null, userId: null, isAuthenticated: false }),
    }),
    { name: 'auth-storage',}
  )