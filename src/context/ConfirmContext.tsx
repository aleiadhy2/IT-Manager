import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ConfirmModal } from '../components/ConfirmModal';

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
  onConfirm: () => void;
}

export interface ConfirmContextType {
  confirmDialog: (options: ConfirmDialogOptions) => void;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export const ConfirmProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [dialogState, setDialogState] = useState<{
    isOpen: boolean;
    options: ConfirmDialogOptions | null;
  }>({
    isOpen: false,
    options: null,
  });

  const confirmDialog = (options: ConfirmDialogOptions) => {
    setDialogState({
      isOpen: true,
      options,
    });
  };

  const handleClose = () => {
    setDialogState((prev) => ({ ...prev, isOpen: false }));
  };

  const handleConfirm = () => {
    if (dialogState.options?.onConfirm) {
      dialogState.options.onConfirm();
    }
    handleClose();
  };

  return (
    <ConfirmContext.Provider value={{ confirmDialog }}>
      {children}
      {dialogState.options && (
        <ConfirmModal
          isOpen={dialogState.isOpen}
          title={dialogState.options.title}
          message={dialogState.options.message}
          confirmText={dialogState.options.confirmText}
          cancelText={dialogState.options.cancelText}
          isDanger={dialogState.options.isDanger}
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

