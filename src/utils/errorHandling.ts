// Error types for different scenarios
export enum ErrorType {
  NETWORK = 'NETWORK',
  API = 'API',
  VALIDATION = 'VALIDATION',
  TIMEOUT = 'TIMEOUT',
  UNKNOWN = 'UNKNOWN'
}

export interface AppError {
  type: ErrorType;
  message: string;
  code?: string | number;
  details?: unknown;
  timestamp: Date;
}

// Create a standardized error object
export function createError(
  type: ErrorType,
  message: string,
  code?: string | number,
  details?: unknown
): AppError {
  return {
    type,
    message,
    code,
    details,
    timestamp: new Date()
  };
}

// Parse different types of errors into standardized format
export function parseError(error: unknown): AppError {
  // Handle fetch/network errors
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return createError(
      ErrorType.NETWORK,
      'Network connection failed. Please check your internet connection and try again.',
      'NETWORK_ERROR',
      error
    );
  }

  // Handle Response errors (HTTP errors)
  if (error instanceof Response) {
    const statusText = error.statusText || 'Unknown error';
    let message = 'An error occurred while processing your request.';
    
    switch (error.status) {
      case 400:
        message = 'Invalid request. Please check your input and try again.';
        break;
      case 401:
        message = 'Authentication required. Please refresh the page.';
        break;
      case 403:
        message = 'Access denied. You do not have permission to perform this action.';
        break;
      case 404:
        message = 'The requested resource was not found.';
        break;
      case 429:
        message = 'Too many requests. Please wait a moment and try again.';
        break;
      case 500:
        message = 'Server error. Please try again later.';
        break;
      case 502:
      case 503:
      case 504:
        message = 'Service temporarily unavailable. Please try again later.';
        break;
    }

    return createError(
      ErrorType.API,
      message,
      error.status,
      { statusText, url: error.url }
    );
  }

  // Handle timeout errors
  if (error instanceof Error && error.name === 'AbortError') {
    return createError(
      ErrorType.TIMEOUT,
      'Request timed out. Please try again.',
      'TIMEOUT',
      error
    );
  }

  // Handle validation errors
  if (error instanceof Error && error.message.includes('validation')) {
    return createError(
      ErrorType.VALIDATION,
      error.message,
      'VALIDATION_ERROR',
      error
    );
  }

  // Handle generic Error objects
  if (error instanceof Error) {
    return createError(
      ErrorType.UNKNOWN,
      error.message || 'An unexpected error occurred.',
      'UNKNOWN_ERROR',
      error
    );
  }

  // Handle string errors
  if (typeof error === 'string') {
    return createError(
      ErrorType.UNKNOWN,
      error,
      'STRING_ERROR'
    );
  }

  // Handle unknown error types
  return createError(
    ErrorType.UNKNOWN,
    'An unexpected error occurred. Please try again.',
    'UNKNOWN_ERROR',
    error
  );
}

// Get user-friendly error message
export function getErrorMessage(error: AppError): string {
  return error.message;
}

// Check if error is retryable
export function isRetryableError(error: AppError): boolean {
  switch (error.type) {
    case ErrorType.NETWORK:
    case ErrorType.TIMEOUT:
      return true;
    case ErrorType.API:
      // Retry on server errors but not client errors
      return typeof error.code === 'number' && error.code >= 500;
    default:
      return false;
  }
}

// Log error for debugging/monitoring
export function logError(error: AppError, context?: string): void {
  const logData = {
    ...error,
    context,
    userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'server',
    url: typeof window !== 'undefined' ? window.location.href : 'server'
  };

  console.error('Application Error:', logData);

  // In production, you might want to send this to an error monitoring service
  if (process.env.NODE_ENV === 'production') {
    // Example: Send to error monitoring service
    // errorMonitoringService.captureError(logData);
  }
}

// Retry utility with exponential backoff
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: AppError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = parseError(error);
      
      // Don't retry if it's not a retryable error
      if (!isRetryableError(lastError)) {
        throw lastError;
      }

      // Don't wait after the last attempt
      if (attempt === maxRetries) {
        break;
      }

      // Exponential backoff with jitter
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

// API call wrapper with error handling
export async function apiCall<T>(
  url: string,
  options: RequestInit = {},
  timeout: number = 10000
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw response;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    clearTimeout(timeoutId);
    throw parseError(error);
  }
}

// Form validation error handler
export function handleValidationError(
  error: unknown,
  setFieldError: (field: string, message: string) => void,
  setGeneralError: (message: string) => void
): void {
  const appError = parseError(error);
  
  if (appError.type === ErrorType.VALIDATION && 
      appError.details && 
      typeof appError.details === 'object' && 
      'field' in appError.details &&
      typeof appError.details.field === 'string') {
    setFieldError(appError.details.field, appError.message);
  } else {
    setGeneralError(appError.message);
  }
  
  logError(appError, 'form_validation');
}