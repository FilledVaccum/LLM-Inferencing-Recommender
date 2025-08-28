import {
  calculateCostScore,
  calculateLatencyScore,
  calculateThroughputScore,
  calculateMemoryFitScore,
  calculateTechniqueBoost,
  calculateCompositeScore,
  scoreAndRankGPUs,
  SCORING_WEIGHTS,
} from '../../src/utils/gpuScoring';
import { GPUSpec, InferenceRequest, MemoryCalculation, OptimizationTechnique } from '../../src/types';

describe('GPU Scoring', () => {
  // Mock GPU specs for testing
  const mockGPU: GPUSpec = {
    id: 'test-gpu',
    name: 'Test GPU',
    vendor: 'NVIDIA',
    memory: 24,
    memoryBandwidth: 900,
    fp16Tflops: 312,
    int8Tflops: 624,
    costPerHour: 3.06,
    availability: 'cloud',
    awsInstanceTypes: ['p4d.xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel'],
  };

  const mockRequest: InferenceRequest = {
    modelId: 'test-model',
    paramCount: 7000000000,
    seqLen: 2048,
    batchSize: 1,
    latencyMs: 100,
    throughputTps: 50,
    techniques: ['vllm', 'quantization'],
  };

  const mockMemoryCalc: MemoryCalculation = {
    modelMemory: 14,
    activationMemory: 0.016,
    bufferMemory: 1.4,
    totalMemory: 15.416,
    recommendedMethod: 'standard-single-gpu',
  };

  describe('calculateCostScore', () => {
    it('should return higher score for lower cost', () => {
      const lowCostScore = calculateCostScore(1.0, 10);
      const highCostScore = calculateCostScore(8.0, 10);
      
      expect(lowCostScore).toBeGreaterThan(highCostScore);
      expect(lowCostScore).toBeCloseTo(0.9, 1);
      expect(highCostScore).toBeCloseTo(0.2, 1);
    });

    it('should return 0 for invalid inputs', () => {
      expect(calculateCostScore(0, 10)).toBe(0);
      expect(calculateCostScore(-1, 10)).toBe(0);
      expect(calculateCostScore(5, 0)).toBe(0);
      expect(calculateCostScore(5, -1)).toBe(0);
    });

    it('should cap score at 0 for very high costs', () => {
      const score = calculateCostScore(15, 10);
      expect(score).toBe(0);
    });
  });

  describe('calculateLatencyScore', () => {
    it('should return high score when meeting latency requirements', () => {
      const score = calculateLatencyScore(mockGPU, mockRequest, 80); // Better than 100ms requirement
      expect(score).toBeGreaterThan(0.8);
    });

    it('should return lower score when not meeting latency requirements', () => {
      const score = calculateLatencyScore(mockGPU, mockRequest, 150); // Worse than 100ms requirement
      expect(score).toBeLessThan(0.8);
      expect(score).toBeGreaterThan(0);
    });

    it('should return 1 when no latency requirement', () => {
      const requestNoLatency = { ...mockRequest, latencyMs: 0 };
      const score = calculateLatencyScore(mockGPU, requestNoLatency, 200);
      expect(score).toBe(1);
    });

    it('should estimate latency when not provided', () => {
      const score = calculateLatencyScore(mockGPU, mockRequest);
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });
  });

  describe('calculateThroughputScore', () => {
    it('should return high score when meeting throughput requirements', () => {
      const score = calculateThroughputScore(mockGPU, mockRequest, 60); // Better than 50 tps requirement
      expect(score).toBeGreaterThan(0.8);
    });

    it('should return lower score when not meeting throughput requirements', () => {
      const score = calculateThroughputScore(mockGPU, mockRequest, 30); // Worse than 50 tps requirement
      expect(score).toBeLessThan(0.8);
      expect(score).toBeGreaterThan(0);
    });

    it('should return 1 when no throughput requirement', () => {
      const requestNoThroughput = { ...mockRequest, throughputTps: 0 };
      const score = calculateThroughputScore(mockGPU, requestNoThroughput, 10);
      expect(score).toBe(1);
    });

    it('should estimate throughput when not provided', () => {
      const score = calculateThroughputScore(mockGPU, mockRequest);
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });
  });

  describe('calculateMemoryFitScore', () => {
    it('should return 1 for optimal memory fit (≤70%)', () => {
      const score = calculateMemoryFitScore(24, { ...mockMemoryCalc, totalMemory: 16 }); // 16/24 = 67%
      expect(score).toBe(1);
    });

    it('should return 0.8 for good memory fit (70-90%)', () => {
      const score = calculateMemoryFitScore(24, { ...mockMemoryCalc, totalMemory: 20 }); // 20/24 = 83%
      expect(score).toBe(0.8);
    });

    it('should return 0.6 for tight memory fit (90-100%)', () => {
      const score = calculateMemoryFitScore(24, { ...mockMemoryCalc, totalMemory: 23 }); // 23/24 = 96%
      expect(score).toBe(0.6);
    });

    it('should return low score for memory that does not fit', () => {
      const score = calculateMemoryFitScore(24, { ...mockMemoryCalc, totalMemory: 30 }); // 30/24 = 125%
      expect(score).toBeLessThan(0.3);
      expect(score).toBeGreaterThanOrEqual(0);
    });

    it('should return 0 for invalid inputs', () => {
      expect(calculateMemoryFitScore(0, mockMemoryCalc)).toBe(0);
      expect(calculateMemoryFitScore(-1, mockMemoryCalc)).toBe(0);
      expect(calculateMemoryFitScore(24, { ...mockMemoryCalc, totalMemory: 0 })).toBe(0);
      expect(calculateMemoryFitScore(24, { ...mockMemoryCalc, totalMemory: -1 })).toBe(0);
    });
  });

  describe('calculateTechniqueBoost', () => {
    it('should return 1 when all techniques are supported', () => {
      const gpuSupport: OptimizationTechnique[] = ['vllm', 'quantization', 'tensor-parallel'];
      const selectedTechniques: OptimizationTechnique[] = ['vllm', 'quantization'];
      
      const score = calculateTechniqueBoost(gpuSupport, selectedTechniques);
      expect(score).toBe(1);
    });

    it('should return partial score when some techniques are supported', () => {
      const gpuSupport: OptimizationTechnique[] = ['vllm', 'tensor-parallel'];
      const selectedTechniques: OptimizationTechnique[] = ['vllm', 'quantization', 'onnx-runtime'];
      
      const score = calculateTechniqueBoost(gpuSupport, selectedTechniques);
      expect(score).toBeCloseTo(1/3, 2); // 1 out of 3 techniques supported
    });

    it('should return 0 when no techniques are supported', () => {
      const gpuSupport: OptimizationTechnique[] = ['flash-attention'];
      const selectedTechniques: OptimizationTechnique[] = ['vllm', 'quantization'];
      
      const score = calculateTechniqueBoost(gpuSupport, selectedTechniques);
      expect(score).toBe(0);
    });

    it('should return 1 when no techniques are selected', () => {
      const gpuSupport: OptimizationTechnique[] = ['vllm', 'quantization'];
      const selectedTechniques: OptimizationTechnique[] = [];
      
      const score = calculateTechniqueBoost(gpuSupport, selectedTechniques);
      expect(score).toBe(1);
    });
  });

  describe('calculateCompositeScore', () => {
    it('should calculate weighted composite score correctly', () => {
      const score = calculateCompositeScore(mockGPU, mockRequest, mockMemoryCalc);
      
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should weight cost most heavily', () => {
      const cheapGPU = { ...mockGPU, costPerHour: 1.0 };
      const expensiveGPU = { ...mockGPU, costPerHour: 10.0 };
      
      const cheapScore = calculateCompositeScore(cheapGPU, mockRequest, mockMemoryCalc);
      const expensiveScore = calculateCompositeScore(expensiveGPU, mockRequest, mockMemoryCalc);
      
      expect(cheapScore).toBeGreaterThan(expensiveScore);
    });

    it('should use provided latency and throughput estimates', () => {
      const score1 = calculateCompositeScore(mockGPU, mockRequest, mockMemoryCalc, 50, 100);
      const score2 = calculateCompositeScore(mockGPU, mockRequest, mockMemoryCalc, 200, 10);
      
      expect(score1).toBeGreaterThan(score2); // Better latency and throughput should score higher
    });
  });

  describe('scoreAndRankGPUs', () => {
    const mockGPUs: GPUSpec[] = [
      {
        ...mockGPU,
        id: 'gpu1',
        name: 'Cheap GPU',
        costPerHour: 1.0,
        fp16Tflops: 100,
      },
      {
        ...mockGPU,
        id: 'gpu2',
        name: 'Fast GPU',
        costPerHour: 5.0,
        fp16Tflops: 500,
      },
      {
        ...mockGPU,
        id: 'gpu3',
        name: 'Expensive GPU',
        costPerHour: 10.0,
        fp16Tflops: 200,
      },
    ];

    it('should return top N GPUs sorted by composite score', () => {
      const results = scoreAndRankGPUs(mockGPUs, mockRequest, mockMemoryCalc, 2);
      
      expect(results).toHaveLength(2);
      expect(results[0].compositeScore).toBeGreaterThanOrEqual(results[1].compositeScore);
      expect(results[0]).toHaveProperty('compositeScore');
    });

    it('should return all GPUs when topN is larger than available GPUs', () => {
      const results = scoreAndRankGPUs(mockGPUs, mockRequest, mockMemoryCalc, 10);
      
      expect(results).toHaveLength(3);
      expect(results[0].compositeScore).toBeGreaterThanOrEqual(results[1].compositeScore);
      expect(results[1].compositeScore).toBeGreaterThanOrEqual(results[2].compositeScore);
    });

    it('should default to top 3 when topN not specified', () => {
      const results = scoreAndRankGPUs(mockGPUs, mockRequest, mockMemoryCalc);
      
      expect(results).toHaveLength(3);
    });
  });

  describe('SCORING_WEIGHTS', () => {
    it('should have correct weight values', () => {
      expect(SCORING_WEIGHTS.cost).toBe(0.4);
      expect(SCORING_WEIGHTS.latency).toBe(0.3);
      expect(SCORING_WEIGHTS.throughput).toBe(0.2);
      expect(SCORING_WEIGHTS.memoryFit).toBe(0.05);
      expect(SCORING_WEIGHTS.techniqueBoost).toBe(0.05);
    });

    it('should sum to 1.0', () => {
      const sum = Object.values(SCORING_WEIGHTS).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1.0, 10);
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle GPUs with zero TFLOPS', () => {
      const zeroTflopsGPU = { ...mockGPU, fp16Tflops: 0, int8Tflops: 0 };
      const score = calculateCompositeScore(zeroTflopsGPU, mockRequest, mockMemoryCalc);
      
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should handle extreme latency requirements', () => {
      const extremeRequest = { ...mockRequest, latencyMs: 1 }; // 1ms requirement
      const score = calculateLatencyScore(mockGPU, extremeRequest, 100);
      
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should handle extreme throughput requirements', () => {
      const extremeRequest = { ...mockRequest, throughputTps: 10000 }; // 10k tps requirement
      const score = calculateThroughputScore(mockGPU, extremeRequest, 50);
      
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1);
    });

    it('should handle empty GPU list', () => {
      const results = scoreAndRankGPUs([], mockRequest, mockMemoryCalc);
      expect(results).toHaveLength(0);
    });

    it('should handle various input scenarios for cost scoring', () => {
      const testCases = [
        { cost: 0.5, maxCost: 10, expectedRange: [0.9, 1.0] },
        { cost: 2.0, maxCost: 10, expectedRange: [0.7, 0.9] },
        { cost: 5.0, maxCost: 10, expectedRange: [0.4, 0.6] },
        { cost: 8.0, maxCost: 10, expectedRange: [0.1, 0.3] },
        { cost: 12.0, maxCost: 10, expectedRange: [0.0, 0.1] },
      ];

      testCases.forEach(({ cost, maxCost, expectedRange }) => {
        const score = calculateCostScore(cost, maxCost);
        expect(score).toBeGreaterThanOrEqual(expectedRange[0]);
        expect(score).toBeLessThanOrEqual(expectedRange[1]);
      });
    });

    it('should handle different memory utilization scenarios', () => {
      const testCases = [
        { gpuMemory: 24, totalMemory: 12, expectedScore: 1 }, // 50% utilization (≤70%)
        { gpuMemory: 24, totalMemory: 16, expectedScore: 1 }, // 67% utilization (≤70%)
        { gpuMemory: 24, totalMemory: 18, expectedScore: 0.8 }, // 75% utilization (70-90%)
        { gpuMemory: 24, totalMemory: 21, expectedScore: 0.8 }, // 87.5% utilization (70-90%)
        { gpuMemory: 24, totalMemory: 23.5, expectedScore: 0.6 }, // 98% utilization (90-100%)
        { gpuMemory: 24, totalMemory: 30, expectedScore: 0.175 }, // 125% utilization (doesn't fit) - Math.max(0, 0.3 - (1.25 - 1) * 0.5)
        { gpuMemory: 24, totalMemory: 36, expectedScore: 0.05 }, // 150% utilization (doesn't fit) - Math.max(0, 0.3 - (1.5 - 1) * 0.5) = 0.05
      ];

      testCases.forEach(({ gpuMemory, totalMemory, expectedScore }) => {
        const memCalc = { ...mockMemoryCalc, totalMemory };
        const score = calculateMemoryFitScore(gpuMemory, memCalc);
        expect(score).toBeCloseTo(expectedScore, 2);
      });
    });

    it('should handle various technique support combinations', () => {
      const testCases = [
        { 
          gpuSupport: ['vllm', 'quantization', 'tensor-parallel'] as OptimizationTechnique[],
          selected: ['vllm', 'quantization'] as OptimizationTechnique[],
          expectedScore: 1
        },
        {
          gpuSupport: ['vllm'] as OptimizationTechnique[],
          selected: ['vllm', 'quantization', 'onnx-runtime'] as OptimizationTechnique[],
          expectedScore: 1/3
        },
        {
          gpuSupport: ['flash-attention'] as OptimizationTechnique[],
          selected: ['vllm', 'quantization'] as OptimizationTechnique[],
          expectedScore: 0
        },
        {
          gpuSupport: ['vllm', 'quantization'] as OptimizationTechnique[],
          selected: [] as OptimizationTechnique[],
          expectedScore: 1
        }
      ];

      testCases.forEach(({ gpuSupport, selected, expectedScore }) => {
        const score = calculateTechniqueBoost(gpuSupport, selected);
        expect(score).toBeCloseTo(expectedScore, 2);
      });
    });

    it('should handle different model sizes and complexity', () => {
      const testCases = [
        { paramCount: 125000000, seqLen: 512, batchSize: 1 }, // Small model
        { paramCount: 1300000000, seqLen: 2048, batchSize: 4 }, // Medium model
        { paramCount: 7000000000, seqLen: 4096, batchSize: 8 }, // Large model
        { paramCount: 70000000000, seqLen: 2048, batchSize: 1 }, // Very large model
      ];

      testCases.forEach(({ paramCount, seqLen, batchSize }) => {
        const request = { ...mockRequest, paramCount, seqLen, batchSize };
        const score = calculateCompositeScore(mockGPU, request, mockMemoryCalc);
        
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(1);
        expect(Number.isFinite(score)).toBe(true);
      });
    });

    it('should handle GPUs with different vendor characteristics', () => {
      const gpuVariants = [
        { ...mockGPU, vendor: 'NVIDIA' as const, fp16Tflops: 312, costPerHour: 3.06 },
        { ...mockGPU, vendor: 'AMD' as const, fp16Tflops: 280, costPerHour: 2.50 },
        { ...mockGPU, vendor: 'AWS' as const, fp16Tflops: 200, costPerHour: 1.80 },
      ];

      gpuVariants.forEach(gpu => {
        const score = calculateCompositeScore(gpu, mockRequest, mockMemoryCalc);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(1);
      });
    });

    it('should handle boundary conditions for latency and throughput', () => {
      // Test exact requirement matches
      const exactLatencyScore = calculateLatencyScore(mockGPU, mockRequest, mockRequest.latencyMs);
      const exactThroughputScore = calculateThroughputScore(mockGPU, mockRequest, mockRequest.throughputTps);
      
      expect(exactLatencyScore).toBeGreaterThanOrEqual(0.8);
      expect(exactThroughputScore).toBeGreaterThanOrEqual(0.8);

      // Test zero requirements
      const zeroLatencyRequest = { ...mockRequest, latencyMs: 0 };
      const zeroThroughputRequest = { ...mockRequest, throughputTps: 0 };
      
      expect(calculateLatencyScore(mockGPU, zeroLatencyRequest, 1000)).toBe(1);
      expect(calculateThroughputScore(mockGPU, zeroThroughputRequest, 1)).toBe(1);
    });

    it('should maintain score consistency across multiple calculations', () => {
      // Run the same calculation multiple times to ensure consistency
      const scores = Array.from({ length: 10 }, () => 
        calculateCompositeScore(mockGPU, mockRequest, mockMemoryCalc)
      );
      
      const firstScore = scores[0];
      scores.forEach(score => {
        expect(score).toBe(firstScore);
      });
    });

    it('should handle ranking with identical scores', () => {
      const identicalGPUs = Array.from({ length: 5 }, (_, i) => ({
        ...mockGPU,
        id: `gpu-${i}`,
        name: `GPU ${i}`,
      }));

      const results = scoreAndRankGPUs(identicalGPUs, mockRequest, mockMemoryCalc, 3);
      
      expect(results).toHaveLength(3);
      // All should have the same score
      const firstScore = results[0].compositeScore;
      results.forEach(result => {
        expect(result.compositeScore).toBe(firstScore);
      });
    });
  });
});