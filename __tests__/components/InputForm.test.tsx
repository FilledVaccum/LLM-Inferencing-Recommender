import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InputForm } from '../../src/components/forms/InputForm';
import { InferenceRequest } from '../../src/types';
import * as errorHandling from '../../src/utils/errorHandling';
import * as formPersistence from '../../src/hooks/useFormPersistence';
import * as networkStatus from '../../src/components/ui/NetworkStatus';

// Mock dependencies
jest.mock('../../src/utils/errorHandling');
jest.mock('../../src/hooks/useFormPersistence');
jest.mock('../../src/components/ui/NetworkStatus');

const mockErrorHandling = errorHandling as jest.Mocked<typeof errorHandling>;
const mockFormPersistence = formPersistence as jest.Mocked<typeof formPersistence>;
const mockNetworkStatus = networkStatus as jest.Mocked<typeof networkStatus>;

// Mock the child components
jest.mock('../../src/components/forms/ModelSelector', () => ({
  ModelSelector: ({ value, onChange, onParameterCountChange, error, disabled }: any) => (
    <div data-testid="model-selector">
      <input
        data-testid="model-selector-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={error ? 'true' : 'false'}
      />
      <button
        data-testid="set-param-count"
        onClick={() => onParameterCountChange(7000000000)}
      >
        Set 7B
      </button>
      {error && <div data-testid="model-selector-error">{error}</div>}
    </div>
  )
}));

jest.mock('../../src/components/forms/NumericInput', () => ({
  NumericInput: ({ label, value, onChange, error, disabled, required }: any) => (
    <div data-testid={`numeric-input-${label.toLowerCase().replace(/\s+/g, '-')}`}>
      <label htmlFor={`input-${label.toLowerCase().replace(/\s+/g, '-')}`}>{label}</label>
      <input
        id={`input-${label.toLowerCase().replace(/\s+/g, '-')}`}
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        required={required}
        aria-invalid={error ? 'true' : 'false'}
        aria-label={label}
      />
      {error && <div data-testid={`${label.toLowerCase().replace(/\s+/g, '-')}-error`}>{error}</div>}
    </div>
  )
}));

jest.mock('../../src/components/forms/PerformanceInputs', () => ({
  PerformanceInputs: ({ latencyMs, throughputTps, onLatencyChange, onThroughputChange, errors, disabled }: any) => (
    <div data-testid="performance-inputs">
      <input
        data-testid="latency-input"
        type="number"
        value={latencyMs}
        onChange={(e) => onLatencyChange(Number(e.target.value))}
        disabled={disabled}
        aria-invalid={errors?.latency ? 'true' : 'false'}
      />
      <input
        data-testid="throughput-input"
        type="number"
        value={throughputTps}
        onChange={(e) => onThroughputChange(Number(e.target.value))}
        disabled={disabled}
        aria-invalid={errors?.throughput ? 'true' : 'false'}
      />
      {errors?.latency && <div data-testid="latency-error">{errors.latency}</div>}
      {errors?.throughput && <div data-testid="throughput-error">{errors.throughput}</div>}
    </div>
  )
}));

jest.mock('../../src/components/forms/OptimizationCheckboxes', () => ({
  OptimizationCheckboxes: ({ selectedTechniques, onChange, disabled }: any) => {
    const [localTechniques, setLocalTechniques] = React.useState(selectedTechniques);
    
    React.useEffect(() => {
      setLocalTechniques(selectedTechniques);
    }, [selectedTechniques]);
    
    return (
      <div data-testid="optimization-checkboxes">
        <input
          data-testid="vllm-checkbox"
          type="checkbox"
          checked={localTechniques.includes('vllm')}
          onChange={(e) => {
            const newTechniques = e.target.checked
              ? [...localTechniques, 'vllm']
              : localTechniques.filter((t: string) => t !== 'vllm');
            setLocalTechniques(newTechniques);
            onChange(newTechniques);
          }}
          disabled={disabled}
        />
        <label>vLLM</label>
      </div>
    );
  }
}));

describe('InputForm', () => {
  const mockOnSubmit = jest.fn();
  
  const defaultProps = {
    onSubmit: mockOnSubmit,
    isLoading: false,
    disabled: false,
  };

  const mockFormPersistenceHook = {
    loadFromStorage: jest.fn(),
    saveToStorage: jest.fn(),
    clearStorage: jest.fn(),
    isStorageAvailable: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mock form persistence hook
    mockFormPersistenceHook.loadFromStorage.mockReturnValue(null);
    mockFormPersistenceHook.saveToStorage.mockImplementation(() => {});
    mockFormPersistenceHook.clearStorage.mockImplementation(() => {});
    mockFormPersistenceHook.isStorageAvailable = true;
    
    // Setup default mocks
    mockFormPersistence.useFormPersistence.mockReturnValue(mockFormPersistenceHook);
    mockNetworkStatus.useNetworkStatus.mockReturnValue(true);
    mockErrorHandling.parseError.mockImplementation((error) => ({
      type: 'UNKNOWN' as any,
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date(),
      code: 'UNKNOWN_ERROR',
      details: error
    }));
    mockErrorHandling.logError.mockImplementation(() => {});
    mockErrorHandling.handleValidationError.mockImplementation((error, fieldHandler, generalHandler) => {
      generalHandler('Validation error occurred');
    });
  });

  describe('Rendering', () => {
    it('should render all form sections', () => {
      render(<InputForm {...defaultProps} />);
      
      expect(screen.getByTestId('model-selector')).toBeInTheDocument();
      expect(screen.getByText('Model Configuration')).toBeInTheDocument();
      expect(screen.getByTestId('performance-inputs')).toBeInTheDocument();
      expect(screen.getByTestId('optimization-checkboxes')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /get top 3 gpu recommendations/i })).toBeInTheDocument();
    });

    it('should render submit button with correct text when not loading', () => {
      render(<InputForm {...defaultProps} />);
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      expect(submitButton).toBeInTheDocument();
      expect(submitButton).not.toBeDisabled();
    });

    it('should render loading state when isLoading is true', () => {
      render(<InputForm {...defaultProps} isLoading={true} />);
      
      expect(screen.getByText('Analyzing Requirements...')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /get top 3 gpu recommendations/i })).toBeDisabled();
    });

    it('should disable form when disabled prop is true', () => {
      render(<InputForm {...defaultProps} disabled={true} />);
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      expect(submitButton).toBeDisabled();
    });
  });

  describe('Form Validation', () => {
    it('should show validation errors for empty required fields', async () => {
      render(<InputForm {...defaultProps} />);
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      
      // Submit form without filling required fields
      await userEvent.click(submitButton);
      
      // Form should be invalid and not submit
      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should validate parameter count bounds', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Set a valid model first
      const modelInput = screen.getByTestId('model-selector-input');
      await userEvent.type(modelInput, 'test-model');
      
      // Set invalid parameter count (too high)
      const paramCountInput = screen.getByRole('spinbutton', { name: /parameter count/i });
      await userEvent.clear(paramCountInput);
      await userEvent.type(paramCountInput, '2000000000000'); // 2T parameters
      
      await waitFor(() => {
        expect(screen.getByTestId('parameter-count-error')).toHaveTextContent('Parameter count seems unrealistically high');
      });
    });

    it('should validate sequence length bounds', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Set invalid sequence length (too high)
      const seqLenInput = screen.getByRole('spinbutton', { name: /sequence length/i });
      await userEvent.clear(seqLenInput);
      await userEvent.type(seqLenInput, '50000');
      
      await waitFor(() => {
        expect(screen.getByTestId('sequence-length-error')).toHaveTextContent('Sequence length must not exceed 32,768');
      });
    });

    it('should validate batch size bounds', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Set invalid batch size (too high)
      const batchSizeInput = screen.getByRole('spinbutton', { name: /batch size/i });
      await userEvent.clear(batchSizeInput);
      await userEvent.type(batchSizeInput, '2000');
      
      await waitFor(() => {
        expect(screen.getByTestId('batch-size-error')).toHaveTextContent('Batch size must not exceed 1,000');
      });
    });

    it('should perform cross-field validation', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Set very low latency and high throughput
      const latencyInput = screen.getByTestId('latency-input');
      const throughputInput = screen.getByTestId('throughput-input');
      
      await userEvent.clear(latencyInput);
      await userEvent.type(latencyInput, '5');
      await userEvent.clear(throughputInput);
      await userEvent.type(throughputInput, '600');
      
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Very low latency with high throughput may not be achievable');
      });
    });
  });

  describe('Form Submission', () => {
    const fillValidForm = async () => {
      const modelInput = screen.getByTestId('model-selector-input');
      await userEvent.type(modelInput, 'test-model');
      
      // Set parameter count using the mock button
      const setParamButton = screen.getByTestId('set-param-count');
      await userEvent.click(setParamButton);
    };

    it('should submit form with valid data', async () => {
      render(<InputForm {...defaultProps} />);
      
      await fillValidForm();
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      await userEvent.click(submitButton);
      
      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith(expect.objectContaining({
          modelId: 'test-model',
          paramCount: 7000000000,
          seqLen: 512,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: []
        }));
      });
    });

    it('should handle submission errors', async () => {
      const error = new Error('Submission failed');
      mockOnSubmit.mockRejectedValueOnce(error);
      
      render(<InputForm {...defaultProps} />);
      
      await fillValidForm();
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      await userEvent.click(submitButton);
      
      await waitFor(() => {
        expect(mockErrorHandling.handleValidationError).toHaveBeenCalledWith(
          error,
          expect.any(Function),
          expect.any(Function)
        );
      });
    });

    it('should prevent submission when offline', async () => {
      mockNetworkStatus.useNetworkStatus.mockReturnValue(false);
      
      render(<InputForm {...defaultProps} />);
      
      await fillValidForm();
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      await userEvent.click(submitButton);
      
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('You are currently offline');
        expect(mockOnSubmit).not.toHaveBeenCalled();
      });
    });

    it('should show submitting state during submission', async () => {
      let resolveSubmit: (value: any) => void;
      const submitPromise = new Promise(resolve => {
        resolveSubmit = resolve;
      });
      mockOnSubmit.mockReturnValue(submitPromise);
      
      render(<InputForm {...defaultProps} />);
      
      await fillValidForm();
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      await userEvent.click(submitButton);
      
      // Should show submitting state
      expect(screen.getByText('Submitting...')).toBeInTheDocument();
      expect(submitButton).toBeDisabled();
      
      // Resolve the submission
      act(() => {
        resolveSubmit!(undefined);
      });
      
      await waitFor(() => {
        expect(screen.queryByText('Submitting...')).not.toBeInTheDocument();
      });
    });
  });

  describe('Form Persistence', () => {
    it('should load data from storage on mount', () => {
      const savedData = {
        modelId: 'saved-model',
        paramCount: 13000000000,
        hiddenSize: 5120,
        seqLen: 1024,
        batchSize: 2,
        latencyMs: 200,
        throughputTps: 100,
        techniques: ['vllm']
      };
      
      mockFormPersistenceHook.loadFromStorage.mockReturnValue(savedData);
      
      render(<InputForm {...defaultProps} />);
      
      expect(mockFormPersistenceHook.loadFromStorage).toHaveBeenCalled();
      expect(screen.getByDisplayValue('saved-model')).toBeInTheDocument();
    });

    it('should save data to storage when form changes', async () => {
      render(<InputForm {...defaultProps} />);
      
      const modelInput = screen.getByTestId('model-selector-input');
      await userEvent.type(modelInput, 'new-model');
      
      await waitFor(() => {
        expect(mockFormPersistenceHook.saveToStorage).toHaveBeenCalledWith(
          expect.objectContaining({
            modelId: 'new-model'
          })
        );
      });
    });

    it('should clear storage when form is reset', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Make form dirty first
      const modelInput = screen.getByTestId('model-selector-input');
      await userEvent.type(modelInput, 'test');
      
      // Reset form
      const resetButton = screen.getByRole('button', { name: /reset form/i });
      await userEvent.click(resetButton);
      
      expect(mockFormPersistenceHook.clearStorage).toHaveBeenCalled();
    });

    it('should show storage status indicators', () => {
      render(<InputForm {...defaultProps} />);
      
      expect(screen.getByText('Saved locally')).toBeInTheDocument();
    });

    it('should handle storage unavailable state', () => {
      mockFormPersistenceHook.isStorageAvailable = false;
      
      render(<InputForm {...defaultProps} />);
      
      expect(screen.getByText('Storage unavailable')).toBeInTheDocument();
    });
  });

  describe('User Interactions', () => {
    it('should update form data when inputs change', async () => {
      render(<InputForm {...defaultProps} />);
      
      const latencyInput = screen.getByTestId('latency-input');
      await userEvent.clear(latencyInput);
      await userEvent.type(latencyInput, '150');
      
      expect(latencyInput).toHaveValue(150);
    });

    it('should clear field errors when input changes', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Create an error first
      const paramCountInput = screen.getByRole('spinbutton', { name: /parameter count/i });
      await userEvent.clear(paramCountInput);
      await userEvent.type(paramCountInput, '2000000000000');
      
      await waitFor(() => {
        expect(screen.getByTestId('parameter-count-error')).toBeInTheDocument();
      });
      
      // Fix the error
      await userEvent.clear(paramCountInput);
      await userEvent.type(paramCountInput, '7000000000');
      
      await waitFor(() => {
        expect(screen.queryByTestId('parameter-count-error')).not.toBeInTheDocument();
      });
    });

    it('should handle optimization technique selection', async () => {
      render(<InputForm {...defaultProps} />);
      
      const vllmCheckbox = screen.getByTestId('vllm-checkbox');
      
      // Initially unchecked
      expect(vllmCheckbox).not.toBeChecked();
      
      // Click to check
      await userEvent.click(vllmCheckbox);
      
      // Should now be checked (the mock handles this)
      expect(vllmCheckbox).toBeChecked();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels and roles', () => {
      render(<InputForm {...defaultProps} />);
      
      const form = screen.getByRole('form', { name: /gpu recommendation configuration form/i });
      expect(form).toBeInTheDocument();
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      expect(submitButton).toHaveAttribute('aria-disabled');
    });

    it('should announce form validation errors', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Create a validation error
      const paramCountInput = screen.getByRole('spinbutton', { name: /parameter count/i });
      await userEvent.clear(paramCountInput);
      await userEvent.type(paramCountInput, '-1');
      
      await waitFor(() => {
        const errorElement = screen.getByTestId('parameter-count-error');
        expect(errorElement).toBeInTheDocument();
      });
    });

    it('should have proper focus management', async () => {
      render(<InputForm {...defaultProps} />);
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      
      // Focus should be manageable
      submitButton.focus();
      expect(submitButton).toHaveFocus();
    });
  });

  describe('Error Handling', () => {
    it('should display general errors', async () => {
      render(<InputForm {...defaultProps} />);
      
      // Simulate a general error by triggering cross-field validation
      const latencyInput = screen.getByTestId('latency-input');
      const throughputInput = screen.getByTestId('throughput-input');
      
      await userEvent.clear(latencyInput);
      await userEvent.type(latencyInput, '5');
      await userEvent.clear(throughputInput);
      await userEvent.type(throughputInput, '600');
      
      await waitFor(() => {
        const errorAlert = screen.getByRole('alert');
        expect(errorAlert).toHaveTextContent('Very low latency with high throughput may not be achievable');
      });
    });

    it('should handle network errors gracefully', async () => {
      mockNetworkStatus.useNetworkStatus.mockReturnValue(false);
      
      render(<InputForm {...defaultProps} />);
      
      const submitButton = screen.getByRole('button', { name: /get top 3 gpu recommendations/i });
      expect(submitButton).toBeDisabled();
    });
  });
});