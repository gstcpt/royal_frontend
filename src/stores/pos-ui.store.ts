import { create } from 'zustand';

export interface PosUiShowroom {
  id: string;
  name: string;
  code?: string;
  cashRegisters?: Array<{ id: string; name: string; isActive?: boolean }>;
}

interface PosUiState {
  mounted: boolean;
  showrooms: PosUiShowroom[];
  selectedPosId: string;
  selectedRegisterId: string;
  activeSession: any | null;
  loading: boolean;
  pausingSession: boolean;
  onSelectPos?: (posId: string) => void;
  onSelectRegister?: (registerId: string) => void;
  onOpenSession?: () => void;
  onPauseResume?: () => void;
  onCloseSession?: () => void;
  onOpenShiftOrders?: () => void;
  onOpenPosSales?: () => void;
  onRefresh?: () => void;
  setPosUi: (patch: Partial<PosUiState>) => void;
  resetPosUi: () => void;
}

export const usePosUiStore = create<PosUiState>((set) => ({
  mounted: false,
  showrooms: [],
  selectedPosId: '',
  selectedRegisterId: '',
  activeSession: null,
  loading: false,
  pausingSession: false,
  setPosUi: (patch) => set((state) => ({ ...state, ...patch })),
  resetPosUi: () =>
    set({
      mounted: false,
      showrooms: [],
      selectedPosId: '',
      selectedRegisterId: '',
      activeSession: null,
      loading: false,
      pausingSession: false,
      onSelectPos: undefined,
      onSelectRegister: undefined,
      onOpenSession: undefined,
      onPauseResume: undefined,
      onCloseSession: undefined,
      onOpenShiftOrders: undefined,
      onOpenPosSales: undefined,
      onRefresh: undefined,
    }),
}));
