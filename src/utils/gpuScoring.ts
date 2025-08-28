import { GPUSpec, InferenceRequest, MemoryCalculation, OptimizationTechnique } from '../types';

/**
 * Scoring weights as defined in requirements 5.1-5.6
 */
export const SCORING_WEIGHTS = {
  cost: 0.4,
  latency: 0.3,
  throughput: 0.2,
  memoryFit: 0.05,
  techniqueBoost: 0.05,
} as const;

/**
 * Calculate cost score - lower cost gets higher score (requirement 5.1)
 * Uses exponential decay to heavily favor lower costs
 */
export function calculateCostScore(costPerHour: number, maxCost: number = 10): number {
  if (costPerHour <= 0) return 0;
  if (maxCost <= 0) return 0;
  
  // Normalize cost to 0-1 range, then invert (lower cost = higher score)
  const normalizedCost = Math.min(costPerHour / maxCost, 1);
  return Math.max(0, 1 - normalizedCost);
}

/**
 * Calculate latency score - meeting/exceeding requirement gets higher score (requirement 5.2)
 */
export function calculateLatencyScore(
  gpu: GPUSpec, 
  requirements: InferenceRequest,
  estimatedLatency?: number
): number {
  // Use provided estimated latency or calculate based on GPU specs
  const actualLatency = estimatedLatency ?? estimateLatency(gpu, requirements);
  
  if (requirements.latencyMs <= 0) return 1; // No latency requirement
  
  if (actualLatency <= requirements.latencyMs) {
    // Bonus for exceeding requirements (lower latency is better)
    const improvement = requirements.latencyMs / actualLatency;
    return Math.min(1, 0.8 + (improvement - 1) * 0.2);
  } else {
    // Penalty for not meeting requirements
    const penalty = actualLatency / requirements.latencyMs;
    return Math.max(0, 1 - (penalty - 1) * 0.5);
  }
}

/**
 * Calculate throughput score - meeting/exceeding target gets higher score (requirement 5.3)
 */
export function calculateThroughputScore(
  gpu: GPUSpec,
  requirements: InferenceRequest,
  estimatedThroughput?: number
): number {
  // Use provided estimated throughput or calculate based on GPU specs
  const actualThroughput = estimatedThroughput ?? estimateThroughput(gpu, requirements);
  
  if (requirements.throughputTps <= 0) return 1; // No throughput requirement
  
  if (actualThroughput >= requirements.throughputTps) {
    // Bonus for exceeding requirements
    const improvement = actualThroughput / requirements.throughputTps;
    return Math.min(1, 0.8 + (improvement - 1) * 0.2);
  } else {
    // Penalty for not meeting requirements
    const shortfall = requirements.throughputTps / actualThroughput;
    return Math.max(0, 1 - (shortfall - 1) * 0.5);
  }
}

/**
 * Calculate memory fit score - better memory fit gets higher score (requirement 5.4)
 */
export function calculateMemoryFitScore(
  gpuMemory: number,
  memoryCalculation: MemoryCalculation
): number {
  if (gpuMemory <= 0 || memoryCalculation.totalMemory <= 0) return 0;
  
  const memoryRatio = memoryCalculation.totalMemory / gpuMemory;
  
  if (memoryRatio <= 0.7) {
    // Optimal fit - plenty of headroom
    return 1;
  } else if (memoryRatio <= 0.9) {
    // Good fit - some headroom
    return 0.8;
  } else if (memoryRatio <= 1.0) {
    // Tight fit - minimal headroom
    return 0.6;
  } else {
    // Doesn't fit - severe penalty
    return Math.max(0, 0.3 - (memoryRatio - 1) * 0.5);
  }
}

/**
 * Calculate technique boost score - GPU support for selected techniques (requirement 5.5)
 */
export function calculateTechniqueBoost(
  gpuOptimizationSupport: OptimizationTechnique[],
  selectedTechniques: OptimizationTechnique[]
): number {
  if (selectedTechniques.length === 0) return 1; // No techniques selected
  
  const supportedCount = selectedTechniques.filter(technique => 
    gpuOptimizationSupport.includes(technique)
  ).length;
  
  return supportedCount / selectedTechniques.length;
}

/**
 * Calculate composite score using weighted algorithm (requirement 5.6)
 */
export function calculateCompositeScore(
  gpu: GPUSpec,
  requirements: InferenceRequest,
  memoryCalculation: MemoryCalculation,
  estimatedLatency?: number,
  estimatedThroughput?: number
): number {
  const costScore = calculateCostScore(gpu.costPerHour);
  const latencyScore = calculateLatencyScore(gpu, requirements, estimatedLatency);
  const throughputScore = calculateThroughputScore(gpu, requirements, estimatedThroughput);
  const memoryScore = calculateMemoryFitScore(gpu.memory, memoryCalculation);
  const techniqueScore = calculateTechniqueBoost(gpu.optimizationSupport, requirements.techniques);
  
  return (
    costScore * SCORING_WEIGHTS.cost +
    latencyScore * SCORING_WEIGHTS.latency +
    throughputScore * SCORING_WEIGHTS.throughput +
    memoryScore * SCORING_WEIGHTS.memoryFit +
    techniqueScore * SCORING_WEIGHTS.techniqueBoost
  );
}

/**
 * Estimate latency based on GPU specifications and requirements
 * This is a simplified estimation - in practice would use more sophisticated models
 */
function estimateLatency(gpu: GPUSpec, requirements: InferenceRequest): number {
  // Base latency calculation using TFLOPS and model complexity
  const baseLatency = (requirements.paramCount * requirements.seqLen) / (gpu.fp16Tflops * 1e12) * 1000;
  
  // Adjust for batch size (larger batches are more efficient)
  const batchAdjustment = Math.max(0.5, 1 / Math.sqrt(requirements.batchSize));
  
  // Memory bandwidth bottleneck
  const memoryLatency = (requirements.paramCount * 2) / (gpu.memoryBandwidth * 1e9) * 1000;
  
  return Math.max(baseLatency * batchAdjustment, memoryLatency);
}

/**
 * Estimate throughput based on GPU specifications and requirements
 * This is a simplified estimation - in practice would use more sophisticated models
 */
function estimateThroughput(gpu: GPUSpec, requirements: InferenceRequest): number {
  // Base throughput calculation
  const computeThroughput = (gpu.fp16Tflops * 1e12) / (requirements.paramCount * requirements.seqLen);
  
  // Memory bandwidth limit
  const memoryThroughput = (gpu.memoryBandwidth * 1e9) / (requirements.paramCount * 2);
  
  // Take the minimum (bottleneck) and adjust for batch size
  const baseThroughput = Math.min(computeThroughput, memoryThroughput);
  
  return baseThroughput * requirements.batchSize;
}

/**
 * Score and rank multiple GPUs, returning top N recommendations
 */
export function scoreAndRankGPUs(
  gpus: GPUSpec[],
  requirements: InferenceRequest,
  memoryCalculation: MemoryCalculation,
  topN: number = 3
): Array<GPUSpec & { compositeScore: number }> {
  const scoredGPUs = gpus.map(gpu => ({
    ...gpu,
    compositeScore: calculateCompositeScore(gpu, requirements, memoryCalculation)
  }));
  
  return scoredGPUs
    .sort((a, b) => b.compositeScore - a.compositeScore)
    .slice(0, topN);
}