import { MemoryCalculation, InferenceMethod } from '../types';

/**
 * Memory calculation parameters and constants
 */
export const MEMORY_CONSTANTS = {
  // Bytes per parameter for different precisions
  FP16_BYTES_PER_PARAM: 2,
  INT8_BYTES_PER_PARAM: 1,
  FP32_BYTES_PER_PARAM: 4,
  
  // Activation multiplier for forward-only inference (requirement 4.2)
  ACTIVATION_MULTIPLIER: 1,
  
  // Buffer memory as percentage of model memory (requirement 4.3)
  BUFFER_MEMORY_RATIO: 0.1,
  
  // Bytes per activation (typically FP16)
  BYTES_PER_ACTIVATION: 2,
} as const;

/**
 * Input parameters for memory calculation
 */
export interface MemoryCalculationInput {
  parameterCount: number;
  sequenceLength: number;
  batchSize: number;
  hiddenSize: number;
  bytesPerParameter?: number;
  bytesPerActivation?: number;
}

/**
 * Validation result for memory calculation inputs
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validate input parameters for memory calculation
 */
export function validateMemoryCalculationInput(input: MemoryCalculationInput): ValidationResult {
  const errors: string[] = [];
  
  if (!Number.isInteger(input.parameterCount) || input.parameterCount <= 0) {
    errors.push('Parameter count must be a positive integer');
  }
  
  if (!Number.isInteger(input.sequenceLength) || input.sequenceLength <= 0) {
    errors.push('Sequence length must be a positive integer');
  }
  
  if (!Number.isInteger(input.batchSize) || input.batchSize <= 0) {
    errors.push('Batch size must be a positive integer');
  }
  
  if (!Number.isInteger(input.hiddenSize) || input.hiddenSize <= 0) {
    errors.push('Hidden size must be a positive integer');
  }
  
  if (input.bytesPerParameter !== undefined && input.bytesPerParameter <= 0) {
    errors.push('Bytes per parameter must be positive');
  }
  
  if (input.bytesPerActivation !== undefined && input.bytesPerActivation <= 0) {
    errors.push('Bytes per activation must be positive');
  }
  
  // Sanity checks for reasonable values
  if (input.parameterCount > 1e12) {
    errors.push('Parameter count seems unreasonably large (> 1T parameters)');
  }
  
  if (input.sequenceLength > 1e6) {
    errors.push('Sequence length seems unreasonably large (> 1M tokens)');
  }
  
  if (input.batchSize > 10000) {
    errors.push('Batch size seems unreasonably large (> 10,000)');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Calculate model weights memory (requirement 4.1)
 * M_model = P × b
 * Where P = parameter count, b = bytes per parameter
 */
export function calculateModelMemory(
  parameterCount: number,
  bytesPerParameter: number = MEMORY_CONSTANTS.FP16_BYTES_PER_PARAM
): number {
  return parameterCount * bytesPerParameter;
}

/**
 * Calculate activation memory (requirement 4.2)
 * M_act = α × B × L × H × b
 * Where α = activation multiplier (~1 for inference), B = batch size,
 * L = sequence length, H = hidden size, b = bytes per activation
 */
export function calculateActivationMemory(
  batchSize: number,
  sequenceLength: number,
  hiddenSize: number,
  bytesPerActivation: number = MEMORY_CONSTANTS.BYTES_PER_ACTIVATION,
  activationMultiplier: number = MEMORY_CONSTANTS.ACTIVATION_MULTIPLIER
): number {
  return activationMultiplier * batchSize * sequenceLength * hiddenSize * bytesPerActivation;
}

/**
 * Calculate buffer memory (requirement 4.3)
 * M_buffer = buffer_ratio × M_model (typically 10% overhead)
 */
export function calculateBufferMemory(
  modelMemory: number,
  bufferRatio: number = MEMORY_CONSTANTS.BUFFER_MEMORY_RATIO
): number {
  return modelMemory * bufferRatio;
}

/**
 * Determine recommended inference method based on memory requirements (requirements 4.4, 4.5, 4.6)
 */
export function determineInferenceMethod(
  modelMemory: number,
  totalMemory: number,
  gpuMemory: number
): InferenceMethod {
  // Convert to GB for comparison (assuming inputs are in bytes)
  const modelMemoryGB = modelMemory / (1024 ** 3);
  const totalMemoryGB = totalMemory / (1024 ** 3);
  
  // Requirement 4.4: If M_model > C_gpu, recommend Sharded Model Parallelism
  if (modelMemoryGB > gpuMemory) {
    return 'sharded-model-parallelism';
  }
  
  // Requirement 4.5: If M_total > C_gpu AND M_model ≤ C_gpu, recommend Quantization or Activation Offloading
  if (totalMemoryGB > gpuMemory && modelMemoryGB <= gpuMemory) {
    return 'quantization-offloading';
  }
  
  // Requirement 4.6: If M_total ≤ C_gpu, recommend Standard Single-GPU Inference
  return 'standard-single-gpu';
}

/**
 * Main function to calculate inference memory requirements and recommend serving methodology
 * Implements the complete algorithm from requirements 4.1-4.6
 */
export function calculateInferenceMemoryAndMethod(
  input: MemoryCalculationInput,
  gpuMemoryGB: number
): MemoryCalculation {
  // Validate inputs
  const validation = validateMemoryCalculationInput(input);
  if (!validation.isValid) {
    throw new Error(`Invalid input parameters: ${validation.errors.join(', ')}`);
  }
  
  if (gpuMemoryGB <= 0) {
    throw new Error('GPU memory must be positive');
  }
  
  // Use provided bytes per parameter or default to FP16
  const bytesPerParameter = input.bytesPerParameter ?? MEMORY_CONSTANTS.FP16_BYTES_PER_PARAM;
  const bytesPerActivation = input.bytesPerActivation ?? MEMORY_CONSTANTS.BYTES_PER_ACTIVATION;
  
  // Calculate memory components
  const modelMemory = calculateModelMemory(input.parameterCount, bytesPerParameter);
  const activationMemory = calculateActivationMemory(
    input.batchSize,
    input.sequenceLength,
    input.hiddenSize,
    bytesPerActivation
  );
  const bufferMemory = calculateBufferMemory(modelMemory);
  const totalMemory = modelMemory + activationMemory + bufferMemory;
  
  // Determine recommended inference method
  const recommendedMethod = determineInferenceMethod(modelMemory, totalMemory, gpuMemoryGB);
  
  return {
    modelMemory: modelMemory / (1024 ** 3), // Convert to GB
    activationMemory: activationMemory / (1024 ** 3), // Convert to GB
    bufferMemory: bufferMemory / (1024 ** 3), // Convert to GB
    totalMemory: totalMemory / (1024 ** 3), // Convert to GB
    recommendedMethod
  };
}

/**
 * Utility function to estimate hidden size from parameter count for common architectures
 * This is a rough approximation when hidden size is not available
 */
export function estimateHiddenSizeFromParams(parameterCount: number): number {
  // Common ratios for transformer models based on popular architectures
  // These are rough approximations based on popular models
  if (parameterCount <= 1e8) { // < 100M params (small models)
    return Math.round(Math.sqrt(parameterCount / 12)); // ~768 for 7M, ~2048 for 50M
  } else if (parameterCount <= 1e9) { // 100M-1B params
    return Math.round(Math.sqrt(parameterCount / 8)); // ~3536 for 100M, ~11180 for 1B
  } else if (parameterCount <= 10e9) { // 1B-10B params
    return Math.round(Math.sqrt(parameterCount / 6)); // ~12910 for 1B, ~40825 for 10B
  } else { // > 10B params
    return Math.round(Math.sqrt(parameterCount / 4)); // ~41833 for 70B
  }
}

/**
 * Helper function to convert memory values between units
 */
export const memoryConverter = {
  bytesToGB: (bytes: number): number => bytes / (1024 ** 3),
  gbToBytes: (gb: number): number => gb * (1024 ** 3),
  bytesToMB: (bytes: number): number => bytes / (1024 ** 2),
  mbToBytes: (mb: number): number => mb * (1024 ** 2),
};