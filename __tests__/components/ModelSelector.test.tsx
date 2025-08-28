import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModelSelector } from '../../src/components/forms/ModelSelector';
import * as errorHandling from '../../src/utils/errorHandling';

// Mock the error handling utilities
jest.mock('../../src/utils/errorHandling');
const mockErrorHandling = errorHandling as jest.Mocked<typeof errorHandling>;

// Mock fetch for API calls
global.fetch = jest.fn();
const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;

describe('ModelSelector', () => {
  const defaultProps = {
    value: '',
    onChange: jest.fn(),
    onParameterCountChange: jest.fn(),
    onHiddenSizeChange: jest.fn(),
    error: undefined,
    disabled: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    mockErrorHandling.apiCall.mockImplementation(async (url: string) => {
      if (url.includes('/api/models/search')) {
        return {
          models: [
            {
              id: 'microsoft/DialoGPT-medium',
              name: 'DialoGPT Medium',
              downloads: 1000000,
              likes: 500,
              tags: ['conversational'],
              pipeline_tag: 'text-generation'
            },
            {
              id: 'gpt2',
              name: 'GPT-2',
              downloads: 2000000,
              likes: 1000,
              tags: ['text-generation'],
              pipeline_tag: 'text-generation'
            }
          ]
        };
      } else if (url.includes('/api/models/')) {
        return {
          metadata: {
            id: 'test-model',
            parameterCount: 117000000,
            hiddenSize: 768,
            vocabularySize: 50257,
            maxSequenceLength: 1024,
            architecture: 'GPT-2',
            quantizationSupport: true
          }
        };
      }
      throw new Error('Unknown API endpoint');
    });

    mockErrorHandling.retryWithBackoff.mockImplementation(async (fn) => fn());
    mockErrorHandling.parseError.mockImplementation((error) => ({
      type: 'UNKNOWN' as any,
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date(),
      code: 'UNKNOWN_ERROR',
      details: error
    }));
    mockErrorHandling.logError.mockImplementation(() => {});
  });

  describe('Rendering', () => {
    it('should render with label and input', () => {
      render(<ModelSelector {...defaultProps} />);
      
      expect(screen.getByLabelText(/model selection/i)).toBeInTheDocument();
      expect(screen.getByRole('combobox')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /open dropdown menu/i })).toBeInTheDocument();
    });

    it('should show error message when error prop is provided', () => {
      render(<ModelSelector {...defaultProps} error="Model is required" />);
      
      expect(screen.getByRole('alert')).toHaveTextContent('Model is required');
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('should be disabled when disabled prop is true', () => {
      render(<ModelSelector {...defaultProps} disabled={true} />);
      
      const input = screen.getByRole('combobox');
      const button = screen.getByRole('button', { name: /open dropdown menu/i });
      
      expect(input).toBeDisabled();
      expect(button).toBeDisabled();
    });

    it('should display current value in input', () => {
      render(<ModelSelector {...defaultProps} value="test-model" />);
      
      expect(screen.getByDisplayValue('test-model')).toBeInTheDocument();
    });
  });

  describe('Dropdown Functionality', () => {
    it('should show common models when dropdown is opened', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /7b parameters/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /13b parameters/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /70b parameters/i })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: /custom model/i })).toBeInTheDocument();
    });

    it('should close dropdown when clicking outside', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      
      // Click outside
      await userEvent.click(document.body);
      
      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      });
    });

    it('should select common model and update parameter count', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      
      const sevenBOption = screen.getByRole('option', { name: /7b parameters/i });
      await userEvent.click(sevenBOption);
      
      expect(defaultProps.onChange).toHaveBeenCalledWith('7B');
      expect(defaultProps.onParameterCountChange).toHaveBeenCalledWith(7000000000);
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    it('should switch to custom input mode', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      await waitFor(() => {
        expect(screen.getByPlaceholderText(/enter hugging face model id/i)).toBeInTheDocument();
      });
    });
  });

  describe('Custom Model Search', () => {
    it('should search for models when typing in custom mode', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      // Type in search term
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'gpt');
      
      // Wait for search to complete
      await waitFor(() => {
        expect(mockErrorHandling.apiCall).toHaveBeenCalledWith(
          expect.stringContaining('/api/models/search?q=gpt')
        );
      });
    });

    it('should call API for search when in custom mode', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'test-search');
      
      // Should make API call for search
      await waitFor(() => {
        expect(mockErrorHandling.apiCall).toHaveBeenCalledWith(
          expect.stringContaining('/api/models/search?q=test-search')
        );
      });
    });

    it('should handle search errors gracefully', async () => {
      mockErrorHandling.apiCall.mockRejectedValueOnce(new Error('Search failed'));
      
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode and search
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'gpt');
      
      // Should handle error without crashing
      await waitFor(() => {
        expect(mockErrorHandling.logError).toHaveBeenCalled();
      });
    });

    it('should debounce search requests', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      const input = screen.getByRole('combobox');
      
      // Type multiple characters quickly
      await userEvent.type(input, 'gpt2');
      
      // Should only make one API call after debounce
      await waitFor(() => {
        expect(mockErrorHandling.apiCall).toHaveBeenCalledTimes(1);
      });
    });

    it('should not search for very short queries', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'g'); // Too short
      
      // Should not make API call for short input
      expect(mockErrorHandling.apiCall).not.toHaveBeenCalled();
    });
  });

  describe('Model Metadata Fetching', () => {
    it('should attempt to fetch metadata when model is selected', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Directly set a custom model value to trigger metadata fetch
      const input = screen.getByRole('combobox');
      await userEvent.clear(input);
      await userEvent.type(input, 'custom-model-id');
      
      // Simulate selecting the model (this would normally happen via dropdown)
      // We'll trigger the onChange directly to simulate selection
      defaultProps.onChange('custom-model-id');
      
      // Wait for potential metadata fetch
      await waitFor(() => {
        // The component should attempt to fetch metadata for non-common models
        expect(mockErrorHandling.apiCall).toHaveBeenCalledWith(
          expect.stringContaining('/api/models/custom-model-id')
        );
      });
    });

    it('should handle metadata fetch errors gracefully', async () => {
      mockErrorHandling.apiCall.mockRejectedValueOnce(new Error('Metadata fetch failed'));
      
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      await userEvent.clear(input);
      await userEvent.type(input, 'failing-model');
      
      // Trigger metadata fetch
      defaultProps.onChange('failing-model');
      
      // Should handle error without crashing
      await waitFor(() => {
        expect(mockErrorHandling.logError).toHaveBeenCalled();
      });
    });

    it('should not fetch metadata for common models', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      
      const sevenBOption = screen.getByRole('option', { name: /7b parameters/i });
      await userEvent.click(sevenBOption);
      
      // Should not make metadata API call for common models
      expect(mockErrorHandling.apiCall).not.toHaveBeenCalledWith(
        expect.stringContaining('/api/models/7B')
      );
    });

    it('should update parameter count when metadata is fetched', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      await userEvent.clear(input);
      await userEvent.type(input, 'test-model');
      
      // Trigger metadata fetch
      defaultProps.onChange('test-model');
      
      await waitFor(() => {
        expect(defaultProps.onParameterCountChange).toHaveBeenCalledWith(117000000);
        expect(defaultProps.onHiddenSizeChange).toHaveBeenCalledWith(768);
      });
    });
  });

  describe('Navigation and Back Button', () => {
    it('should allow going back to common models from custom mode', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      // Open dropdown again and go back
      await userEvent.click(dropdownButton);
      
      await waitFor(() => {
        expect(screen.getByText('Back to common models')).toBeInTheDocument();
      });
      
      const backButton = screen.getByText('Back to common models');
      await userEvent.click(backButton);
      
      // Should show common models again
      expect(screen.getByRole('option', { name: /7b parameters/i })).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA attributes', () => {
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(input).toHaveAttribute('aria-haspopup', 'listbox');
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
      expect(input).toHaveAttribute('aria-required', 'true');
    });

    it('should update ARIA attributes when dropdown opens', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      
      await userEvent.click(dropdownButton);
      
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    it('should have proper option roles and selection states', async () => {
      render(<ModelSelector {...defaultProps} value="7B" />);
      
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      
      const sevenBOption = screen.getByRole('option', { name: /7b parameters/i });
      expect(sevenBOption).toHaveAttribute('aria-selected', 'true');
      
      const thirteenBOption = screen.getByRole('option', { name: /13b parameters/i });
      expect(thirteenBOption).toHaveAttribute('aria-selected', 'false');
    });

    it('should have proper focus management', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      
      // Focus should work properly
      input.focus();
      expect(input).toHaveFocus();
      
      dropdownButton.focus();
      expect(dropdownButton).toHaveFocus();
    });
  });

  describe('Input Handling', () => {
    it('should call onChange when input value changes', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'test-model');
      
      expect(defaultProps.onChange).toHaveBeenCalledWith('test-model');
    });

    it('should handle focus events correctly', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      const input = screen.getByRole('combobox');
      await userEvent.click(input);
      
      // Should open dropdown on focus
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    it('should clear search results when input is too short', async () => {
      render(<ModelSelector {...defaultProps} />);
      
      // Switch to custom mode
      const dropdownButton = screen.getByRole('button', { name: /open dropdown menu/i });
      await userEvent.click(dropdownButton);
      const customOption = screen.getByRole('option', { name: /custom model/i });
      await userEvent.click(customOption);
      
      const input = screen.getByRole('combobox');
      await userEvent.type(input, 'g'); // Too short
      
      // Should not make API call for short input
      expect(mockErrorHandling.apiCall).not.toHaveBeenCalled();
    });
  });
});