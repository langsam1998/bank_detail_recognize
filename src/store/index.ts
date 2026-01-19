import { create } from 'zustand';
import { MatchResponse } from '../services/api';

interface AppState {
    results: MatchResponse | null;
    isLoading: boolean;
    error: string | null;
    setResults: (results: MatchResponse) => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
}

export const useStore = create<AppState>((set) => ({
    results: null,
    isLoading: false,
    error: null,
    setResults: (results) => set({ results }),
    setLoading: (loading) => set({ isLoading: loading }),
    setError: (error) => set({ error }),
}));
