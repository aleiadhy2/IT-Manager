import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ConfirmModal } from '../components/ConfirmModal';

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

interface ConfirmContextType {
  confirmDialog: (options: ConfirmOptions) => void;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [modalState, setModalState] = useState<ConfirmOptions | null>(null);

  const confirmDialog = (options: ConfirmOptions) => {
    setModalState(options);
  };

  const handleClose = () => {
    if (modalState?.onCancel) {
      modalState.onCancel();
    }
    setModalState(null);
  };

  const handleConfirm = () => {
    if (modalState?.onConfirm) {
      modalState.onConfirm();
    }
    setModalState(null);
  };

  return (
    <ConfirmContext.Provider value={{ confirmDialog }}>
      {children}
      {modalState && (
        <ConfirmModal
          isOpen={true}
          title={modalState.title}
          message={modalState.message}
          confirmText={modalState.confirmText}
          cancelText={modalState.cancelText}
          isDanger={modalState.isDanger ?? true}
          onConfirm={handleConfirm}
          onClose={handleClose}
        />
      )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = (): ConfirmContextType => {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context;
};
