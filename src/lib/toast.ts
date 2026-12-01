import toast from 'react-hot-toast';

/**
 * Ensures any message string begins with a capital letter for consistent UI formatting.
 */
export function capitalizeMessage(message: any): any {
  if (typeof message === 'string') {
    const trimmed = message.trim();
    if (!trimmed) return message;
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }
  return message;
}

// Enhance the react-hot-toast singleton so all toasts across the app start with a capital letter
const originalError = toast.error.bind(toast);
const originalSuccess = toast.success.bind(toast);
const originalLoading = toast.loading.bind(toast);

(toast as any).error = (message: any, opts?: any) => {
  return originalError(capitalizeMessage(message), opts);
};

(toast as any).success = (message: any, opts?: any) => {
  return originalSuccess(capitalizeMessage(message), opts);
};

(toast as any).loading = (message: any, opts?: any) => {
  return originalLoading(capitalizeMessage(message), opts);
};

export default toast;
