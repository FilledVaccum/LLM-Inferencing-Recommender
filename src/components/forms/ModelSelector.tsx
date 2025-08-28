'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { InlineSpinner } from '@/components/ui/LoadingSpinner';
import { apiCall, parseError, logError, retryWithBackoff } from '@/utils/errorHandling';

interface ModelSelectorProps {
  value: string;
  onChange: (value: string) => void;
  onParameterCountChange: (count: number) => void;
  onHiddenSizeChange?: (hiddenSize: number) => void;
  error?: string;
  disabled?: boolean;
}

interface HuggingFaceModel {
  id: string;
  name: string;
  downloads: number;
  likes: number;
  tags: string[];
  pipeline_tag?: string;
  library_name?: string;
}

interface ModelMetadata {
  id: string;
  parameterCount: number;
  hiddenSize: number;
  vocabularySize: number;
  maxSequenceLength: number;
  architecture: string;
  quantizationSupport: boolean;
}

const COMMON_MODELS = [
  { id: '7B', label: '7B Parameters', paramCount: 7000000000 },
  { id: '13B', label: '13B Parameters', paramCount: 13000000000 },
  { id: '70B', label: '70B Parameters', paramCount: 70000000000 },
];

export function ModelSelector({ 
  value, 
  onChange, 
  onParameterCountChange,
  onHiddenSizeChange,
  error, 
  disabled = false 
}: ModelSelectorProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(value);
  const [isCustomInput, setIsCustomInput] = useState(false);
  const [searchResults, setSearchResults] = useState<HuggingFaceModel[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setSearchTerm(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      // Clean up search timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Debounced search function
  const debouncedSearch = useCallback(async (query: string) => {
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const data = await retryWithBackoff(
        () => apiCall<{ models: HuggingFaceModel[] }>(`/api/models/search?q=${encodeURIComponent(query)}`),
        2, // Max 2 retries for search
        500 // 500ms base delay
      );
      
      setSearchResults(data.models || []);
    } catch (error) {
      const appError = parseError(error);
      setSearchError(appError.message);
      setSearchResults([]);
      logError(appError, 'model_search');
    } finally {
      setIsSearching(false);
    }
  }, []);

  // Fetch model metadata
  const fetchModelMetadata = useCallback(async (modelId: string) => {
    if (!modelId || COMMON_MODELS.some(m => m.id === modelId)) {
      return; // Skip for common models or empty IDs
    }

    setIsLoadingMetadata(true);

    try {
      const data = await retryWithBackoff(
        () => apiCall<{ metadata: ModelMetadata }>(`/api/models/${encodeURIComponent(modelId)}`),
        2, // Max 2 retries for metadata
        1000 // 1s base delay
      );

      // Auto-populate the form with metadata
      onParameterCountChange(data.metadata.parameterCount);
      if (onHiddenSizeChange) {
        onHiddenSizeChange(data.metadata.hiddenSize);
      }
    } catch (error) {
      const appError = parseError(error);
      // Don't show error to user for metadata failures, just log it
      logError(appError, 'model_metadata_fetch');
    } finally {
      setIsLoadingMetadata(false);
    }
  }, [onParameterCountChange, onHiddenSizeChange]);

  const handleCommonModelSelect = (model: typeof COMMON_MODELS[0]) => {
    onChange(model.id);
    onParameterCountChange(model.paramCount);
    setSearchTerm(model.id);
    setIsDropdownOpen(false);
    setIsCustomInput(false);
  };

  const handleCustomInputToggle = () => {
    setIsCustomInput(true);
    setIsDropdownOpen(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setSearchTerm(newValue);
    onChange(newValue);
    
    // If it matches a common model, auto-set parameter count
    const commonModel = COMMON_MODELS.find(m => m.id === newValue);
    if (commonModel) {
      onParameterCountChange(commonModel.paramCount);
    } else if (isCustomInput && newValue.length >= 2) {
      // Clear previous timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }

      // Debounce search
      searchTimeoutRef.current = setTimeout(() => {
        debouncedSearch(newValue);
      }, 300);
    }

    // Clear search results if input is too short
    if (newValue.length < 2) {
      setSearchResults([]);
    }
  };

  const handleInputFocus = () => {
    if (!isCustomInput) {
      setIsDropdownOpen(true);
    } else {
      // Show search results if we have them
      if (searchResults.length > 0 || searchTerm.length >= 2) {
        setIsDropdownOpen(true);
      }
    }
  };

  const handleModelSelect = async (modelId: string) => {
    onChange(modelId);
    setSearchTerm(modelId);
    setIsDropdownOpen(false);
    setSearchResults([]);
    
    // Fetch metadata for the selected model
    await fetchModelMetadata(modelId);
  };

  const inputId = 'model-selector-input';
  const dropdownId = 'model-dropdown';
  const helpId = 'model-help';
  const errorId = 'model-error';

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-medium text-foreground">
        Model Selection
        <span className="text-red-500 ml-1" aria-label="required">*</span>
      </label>
      
      <div className="relative" ref={dropdownRef}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          placeholder={isCustomInput ? "Enter Hugging Face model ID (e.g., microsoft/DialoGPT-medium)" : "Select model size or enter custom model"}
          disabled={disabled}
          required
          className={`
            w-full px-3 py-3 border rounded-lg bg-input text-foreground
            focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent
            disabled:opacity-50 disabled:cursor-not-allowed
            min-h-[48px] touch-manipulation
            ${error ? 'border-red-500' : 'border-border'}
          `}
          aria-describedby={error ? errorId : helpId}
          aria-invalid={error ? 'true' : 'false'}
          aria-expanded={isDropdownOpen}
          aria-haspopup="listbox"
          aria-controls={dropdownId}
          aria-required="true"
          role="combobox"
          aria-autocomplete="list"
        />
        
        {/* Dropdown arrow */}
        <button
          type="button"
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          disabled={disabled}
          className="absolute right-2 top-1/2 transform -translate-y-1/2 p-2 hover:bg-secondary rounded focus:outline-none focus:ring-2 focus:ring-ring min-h-[44px] min-w-[44px] touch-manipulation active:bg-secondary/80"
          aria-label={`${isDropdownOpen ? 'Close' : 'Open'} dropdown menu`}
          aria-expanded={isDropdownOpen}
          aria-controls={dropdownId}
          tabIndex={-1}
        >
          <svg
            className={`w-4 h-4 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Dropdown menu */}
        {isDropdownOpen && !disabled && (
          <div 
            id={dropdownId} 
            className="absolute z-10 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-64 overflow-y-auto"
            role="listbox"
            aria-label="Model selection options"
          >
            <div className="py-1">
              {!isCustomInput ? (
                // Show common models when not in custom input mode
                <>
                  {COMMON_MODELS.map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => handleCommonModelSelect(model)}
                      className="w-full px-3 py-3 text-left hover:bg-secondary focus:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset min-h-[48px] touch-manipulation active:bg-secondary/80"
                      role="option"
                      aria-selected={value === model.id}
                      aria-describedby={`${model.id}-description`}
                    >
                      <div className="font-medium">{model.label}</div>
                      <div id={`${model.id}-description`} className="text-sm text-muted-foreground">
                        {(model.paramCount / 1000000000).toFixed(0)}B parameters
                      </div>
                    </button>
                  ))}
                  
                  <div className="border-t border-border my-1"></div>
                  
                  <button
                    type="button"
                    onClick={handleCustomInputToggle}
                    className="w-full px-3 py-3 text-left hover:bg-secondary focus:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset min-h-[48px] touch-manipulation active:bg-secondary/80"
                    role="option"
                    aria-selected={false}
                    aria-describedby="custom-model-description"
                  >
                    <div className="font-medium">Custom Model</div>
                    <div id="custom-model-description" className="text-sm text-muted-foreground">
                      Enter Hugging Face model ID
                    </div>
                  </button>
                </>
              ) : (
                // Show search results when in custom input mode
                <>
                  {isSearching && (
                    <div className="px-3 py-2 text-sm text-muted-foreground flex items-center" role="status" aria-live="polite">
                      <InlineSpinner size="sm" className="mr-2" />
                      Searching models...
                    </div>
                  )}
                  
                  {searchError && (
                    <div className="px-3 py-2 text-sm text-red-500" role="alert">
                      {searchError}
                    </div>
                  )}
                  
                  {!isSearching && !searchError && searchResults.length === 0 && searchTerm.length >= 2 && (
                    <div className="px-3 py-2 text-sm text-muted-foreground" role="status">
                      No models found. Try a different search term.
                    </div>
                  )}
                  
                  {searchResults.map((model) => (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => handleModelSelect(model.id)}
                      className="w-full px-3 py-3 text-left hover:bg-secondary focus:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset min-h-[48px] touch-manipulation active:bg-secondary/80"
                      role="option"
                      aria-selected={value === model.id}
                      aria-describedby={`${model.id.replace(/[^a-zA-Z0-9]/g, '-')}-stats`}
                    >
                      <div className="font-medium text-sm">{model.id}</div>
                      <div id={`${model.id.replace(/[^a-zA-Z0-9]/g, '-')}-stats`} className="text-xs text-muted-foreground flex items-center gap-2">
                        {model.downloads > 0 && (
                          <span aria-label={`${model.downloads.toLocaleString()} downloads`}>
                            <span aria-hidden="true">↓</span> {model.downloads.toLocaleString()}
                          </span>
                        )}
                        {model.likes > 0 && (
                          <span aria-label={`${model.likes.toLocaleString()} likes`}>
                            <span aria-hidden="true">♥</span> {model.likes.toLocaleString()}
                          </span>
                        )}
                        {model.pipeline_tag && (
                          <span className="bg-secondary px-1 rounded text-xs" aria-label={`Pipeline: ${model.pipeline_tag}`}>
                            {model.pipeline_tag}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                  
                  {searchResults.length > 0 && (
                    <div className="border-t border-border my-1"></div>
                  )}
                  
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomInput(false);
                      setSearchResults([]);
                      setSearchTerm('');
                      onChange('');
                    }}
                    className="w-full px-3 py-3 text-left hover:bg-secondary focus:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset text-sm min-h-[48px] touch-manipulation active:bg-secondary/80"
                    role="option"
                    aria-selected={false}
                    aria-label="Go back to common model selection"
                  >
                    <span aria-hidden="true">←</span> Back to common models
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      
      <div className="flex items-center justify-between">
        <p id={helpId} className="text-xs text-muted-foreground">
          {isCustomInput 
            ? "Enter a Hugging Face model ID for automatic parameter detection"
            : "Choose a common model size or select 'Custom Model' for specific models"
          }
        </p>
        
        {isLoadingMetadata && (
          <div className="flex items-center text-xs text-muted-foreground" role="status" aria-live="polite">
            <InlineSpinner size="sm" className="mr-1 w-3 h-3" />
            Loading metadata...
          </div>
        )}
      </div>
      
      {error && (
        <p id={errorId} className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}