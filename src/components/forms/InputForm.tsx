'use client';

import { useState, useEffect, useCallback } from 'react';
import { InferenceRequest, OptimizationTechnique } from '@/types';
import { ModelSelector } from './ModelSelector';
import { NumericInput } from './NumericInput';
import { PerformanceInputs } from './PerformanceInputs';
import { OptimizationCheckboxes } from './OptimizationCheckboxes';
import { useFormPersistence } from '@/hooks/useFormPersistence';
import { InlineSpinner } from '@/components/ui/LoadingSpinner';
import { parseError, logError, handleValidationError } from '@/utils/errorHandling';
import { useNetworkStatus } from '@/components/ui/NetworkStatus';

interface InputFormProps {
  onSubmit: (request: InferenceRequest) => void;
  isLoading?: boolean;
  disabled?: boolean;
}

interface FormData {
  modelId: string;
  paramCount: number;
  hiddenSize: number;
  seqLen: number;
  batchSize: number;
  latencyMs: number;
  throughputTps: number;
  techniques: OptimizationTechnique[];
}

interface FormErrors {
  modelId?: string;
  paramCount?: string;
  seqLen?: string;
  batchSize?: string;
  latency?: string;
  throughput?: string;
  general?: string;
}

interface FormState {
  data: FormData;
  errors: FormErrors;
  isValid: boolean;
  isDirty: boolean;
  isSubmitting: boolean;
}

const INITIAL_FORM_DATA: FormData = {
  modelId: '',
  paramCount: 0,
  hiddenSize: 4096,
  seqLen: 512,
  batchSize: 1,
  latencyMs: 100,
  throughputTps: 50,
  techniques: []
};

const STORAGE_KEY = 'llm-gpu-form-data';
const STORAGE_VERSION = '1.0';

export function InputForm({ onSubmit, isLoading = false, disabled = false }: InputFormProps) {
  const [formState, setFormState] = useState<FormState>({
    data: INITIAL_FORM_DATA,
    errors: {},
    isValid: false,
    isDirty: false,
    isSubmitting: false
  });

  const isOnline = useNetworkStatus();

  // Initialize form persistence
  const {
    loadFromStorage: loadFormFromStorage,
    saveToStorage: saveFormToStorage,
    clearStorage: clearFormStorage,
    isStorageAvailable
  } = useFormPersistence({
    key: STORAGE_KEY,
    version: STORAGE_VERSION,
    debounceMs: 500,
    initialData: INITIAL_FORM_DATA
  });

  // Load form data from localStorage on mount
  useEffect(() => {
    const savedData = loadFormFromStorage();
    if (savedData) {
      setFormState(prev => ({
        ...prev,
        data: savedData,
        isDirty: false
      }));
    }
  }, [loadFormFromStorage]);

  // Save form data to localStorage whenever it changes
  useEffect(() => {
    if (formState.isDirty && isStorageAvailable) {
      saveFormToStorage(formState.data);
    }
  }, [formState.data, formState.isDirty, saveFormToStorage, isStorageAvailable]);

  const validateFormData = useCallback((data: FormData): FormErrors => {
    const errors: FormErrors = {};

    // Model validation
    if (!data.modelId.trim()) {
      errors.modelId = 'Model selection is required';
    }

    // Parameter count validation
    if (data.paramCount <= 0) {
      errors.paramCount = 'Parameter count must be greater than 0';
    } else if (data.paramCount > 1e12) {
      errors.paramCount = 'Parameter count seems unrealistically high';
    }

    // Sequence length validation
    if (data.seqLen <= 0) {
      errors.seqLen = 'Sequence length must be greater than 0';
    } else if (data.seqLen > 32768) {
      errors.seqLen = 'Sequence length must not exceed 32,768';
    }

    // Batch size validation
    if (data.batchSize <= 0) {
      errors.batchSize = 'Batch size must be greater than 0';
    } else if (data.batchSize > 1000) {
      errors.batchSize = 'Batch size must not exceed 1,000';
    }

    // Latency validation
    if (data.latencyMs <= 0) {
      errors.latency = 'Latency must be greater than 0';
    } else if (data.latencyMs > 10000) {
      errors.latency = 'Latency must not exceed 10,000 ms';
    }

    // Throughput validation
    if (data.throughputTps <= 0) {
      errors.throughput = 'Throughput must be greater than 0';
    } else if (data.throughputTps > 1000) {
      errors.throughput = 'Throughput must not exceed 1,000 tokens/sec';
    }

    // Cross-field validation
    if (data.latencyMs < 10 && data.throughputTps > 500) {
      errors.general = 'Very low latency with high throughput may not be achievable';
    }

    return errors;
  }, []);

  // Validate form whenever data changes
  useEffect(() => {
    const errors = validateFormData(formState.data);
    const isValid = Object.keys(errors).length === 0;
    
    setFormState(prev => ({
      ...prev,
      errors,
      isValid
    }));
  }, [formState.data, validateFormData]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check network status
    if (!isOnline) {
      setFormState(prev => ({
        ...prev,
        errors: {
          general: 'You are currently offline. Please check your internet connection and try again.'
        }
      }));
      return;
    }
    
    // Set submitting state
    setFormState(prev => ({ ...prev, isSubmitting: true, errors: {} }));
    
    try {
      // Final validation before submission
      const errors = validateFormData(formState.data);
      
      if (Object.keys(errors).length > 0) {
        setFormState(prev => ({
          ...prev,
          errors,
          isSubmitting: false
        }));
        return;
      }

      // Submit the form
      await onSubmit(formState.data);
      
      // Reset submitting state on success
      setFormState(prev => ({ ...prev, isSubmitting: false }));
      
    } catch (error) {
      // Handle submission errors with proper error parsing
      const appError = parseError(error);
      
      handleValidationError(
        error,
        (field, message) => {
          setFormState(prev => ({
            ...prev,
            isSubmitting: false,
            errors: { ...prev.errors, [field]: message }
          }));
        },
        (message) => {
          setFormState(prev => ({
            ...prev,
            isSubmitting: false,
            errors: { general: message }
          }));
        }
      );
      
      logError(appError, 'form_submission');
    }
  }, [formState.data, onSubmit, validateFormData, isOnline]);

  const updateFormData = useCallback(<K extends keyof FormData>(key: K, value: FormData[K]) => {
    setFormState(prev => ({
      ...prev,
      data: { ...prev.data, [key]: value },
      isDirty: true,
      errors: {
        ...prev.errors,
        [key]: undefined, // Clear field-specific error
        general: undefined // Clear general error
      }
    }));
  }, []);

  const resetForm = useCallback(() => {
    setFormState({
      data: INITIAL_FORM_DATA,
      errors: {},
      isValid: false,
      isDirty: false,
      isSubmitting: false
    });
    
    // Clear localStorage
    clearFormStorage();
  }, [clearFormStorage]);

  const isFormDisabled = disabled || isLoading || formState.isSubmitting || !isOnline;
  const showLoadingState = isLoading || formState.isSubmitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate aria-label="GPU recommendation configuration form">
      {/* General Error Display */}
      {formState.errors.general && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4" role="alert" aria-live="assertive">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 text-red-500" aria-hidden="true">⚠</div>
            <p className="text-sm text-red-700 dark:text-red-300">
              {formState.errors.general}
            </p>
          </div>
        </div>
      )}

      {/* Model Selection */}
      <ModelSelector
        value={formState.data.modelId}
        onChange={(value) => updateFormData('modelId', value)}
        onParameterCountChange={(count) => updateFormData('paramCount', count)}
        onHiddenSizeChange={(hiddenSize) => updateFormData('hiddenSize', hiddenSize)}
        error={formState.errors.modelId}
        disabled={isFormDisabled}
      />

      {/* Model Configuration */}
      <fieldset className="space-y-4">
        <legend className="text-lg font-medium text-foreground">Model Configuration</legend>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <NumericInput
            label="Parameter Count"
            value={formState.data.paramCount}
            onChange={(value) => updateFormData('paramCount', value)}
            min={1}
            step={1000000}
            placeholder="7000000000"
            error={formState.errors.paramCount}
            helpText="Total number of model parameters"
            required
            disabled={isFormDisabled}
          />
          
          <NumericInput
            label="Hidden Size"
            value={formState.data.hiddenSize}
            onChange={(value) => updateFormData('hiddenSize', value)}
            min={1}
            step={1}
            placeholder="4096"
            helpText="Model hidden dimension size"
            disabled={isFormDisabled}
          />
          
          <NumericInput
            label="Sequence Length"
            value={formState.data.seqLen}
            onChange={(value) => updateFormData('seqLen', value)}
            min={1}
            max={32768}
            step={1}
            placeholder="512"
            error={formState.errors.seqLen}
            helpText="Maximum input sequence length"
            required
            disabled={isFormDisabled}
          />
          
          <NumericInput
            label="Batch Size"
            value={formState.data.batchSize}
            onChange={(value) => updateFormData('batchSize', value)}
            min={1}
            max={1000}
            step={1}
            placeholder="1"
            error={formState.errors.batchSize}
            helpText="Number of sequences processed together"
            required
            disabled={isFormDisabled}
          />
        </div>
      </fieldset>

      {/* Performance Requirements */}
      <PerformanceInputs
        latencyMs={formState.data.latencyMs}
        throughputTps={formState.data.throughputTps}
        onLatencyChange={(value) => updateFormData('latencyMs', value)}
        onThroughputChange={(value) => updateFormData('throughputTps', value)}
        errors={{ latency: formState.errors.latency, throughput: formState.errors.throughput }}
        disabled={isFormDisabled}
      />

      {/* Optimization Techniques */}
      <OptimizationCheckboxes
        selectedTechniques={formState.data.techniques}
        onChange={(techniques) => updateFormData('techniques', techniques)}
        disabled={isFormDisabled}
      />

      {/* Form Actions */}
      <div className="pt-4 space-y-3">
        {/* Submit Button */}
        <button
          type="submit"
          disabled={isFormDisabled || !formState.isValid}
          className={`
            w-full px-6 py-3 rounded-lg font-medium text-primary-foreground
            transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2
            min-h-[48px] touch-manipulation
            ${isFormDisabled || !formState.isValid
              ? 'bg-muted text-muted-foreground cursor-not-allowed' 
              : 'bg-primary hover:bg-primary/90 active:bg-primary/80'
            }
          `}
          aria-describedby="submit-help"
          aria-disabled={isFormDisabled || !formState.isValid}
        >
          {showLoadingState ? (
            <div className="flex items-center justify-center gap-2">
              <InlineSpinner size="sm" className="border-primary-foreground" />
              <span aria-live="polite">
                {formState.isSubmitting ? 'Submitting...' : 'Analyzing Requirements...'}
              </span>
            </div>
          ) : (
            'Get Top 3 GPU Recommendations'
          )}
        </button>
        
        {/* Hidden help text for submit button */}
        <div className="sr-only">
          <p id="submit-help">
            {isFormDisabled || !formState.isValid 
              ? 'Please fill out all required fields correctly before submitting'
              : 'Submit the form to get GPU recommendations based on your configuration'
            }
          </p>
        </div>

        {/* Form Status Indicators */}
        <div className="flex justify-between items-center text-xs text-muted-foreground" role="status" aria-live="polite">
          <div className="flex items-center gap-4">
            {formState.isDirty && isStorageAvailable && (
              <span className="flex items-center gap-1" aria-label="Form is being auto-saved">
                <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" aria-hidden="true"></div>
                Auto-saving...
              </span>
            )}
            {!formState.isDirty && isStorageAvailable && (
              <span className="flex items-center gap-1 text-green-600" aria-label="Form data saved locally">
                <div className="w-2 h-2 bg-green-500 rounded-full" aria-hidden="true"></div>
                Saved locally
              </span>
            )}
            {!isStorageAvailable && (
              <span className="flex items-center gap-1 text-orange-600" aria-label="Local storage is not available">
                <div className="w-2 h-2 bg-orange-500 rounded-full" aria-hidden="true"></div>
                Storage unavailable
              </span>
            )}
            {formState.isValid && (
              <span className="flex items-center gap-1 text-green-600" aria-label="Form is valid and ready to submit">
                <div className="w-2 h-2 bg-green-500 rounded-full" aria-hidden="true"></div>
                Form valid
              </span>
            )}
          </div>
          
          {(formState.isDirty || !isStorageAvailable) && (
            <button
              type="button"
              onClick={resetForm}
              disabled={isFormDisabled}
              className="text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded px-2 py-1 min-h-[44px] touch-manipulation"
              aria-label="Reset form to initial values"
            >
              Reset form
            </button>
          )}
        </div>
      </div>
    </form>
  );
}