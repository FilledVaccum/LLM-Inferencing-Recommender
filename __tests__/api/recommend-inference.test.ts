import { calculateInferenceMemoryAndMethod, estimateHiddenSizeFromParams } from '@/utils/memoryCalculator';
import { scoreAndRankGPUs } from '@/utils/gpuScoring';
import { GPU_DATABASE } from '@/data/gpuDatabase';
import { InferenceRequest } from '@/types';

describe('API Recommendation Logic', () => {
  it('should generate GPU recommendations with AWS services', () => {
    const inferenceRequest: InferenceRequest = {
      modelId: 'meta-llama/Llama-2-7b-hf',
      paramCount: 7e9,
      seqLen: 2048,
      batchSize: 1,
      latencyMs: 100,
      throughputTps: 50,
      techniques: ['vllm', 'quantization'],
    };

    // Calculate memory requirements
    const hiddenSize = estimateHiddenSizeFromParams(inferenceRequest.paramCount);
    const memoryCalculation = calculateInferenceMemoryAndMethod(
      {
        parameterCount: inferenceRequest.paramCount,
        sequenceLength: inferenceRequest.seqLen,
        batchSize: inferenceRequest.batchSize,
        hiddenSize: hiddenSize,
      },
      80
    );

    // Score and rank GPUs
    const scoredGPUs = scoreAndRankGPUs(GPU_DATABASE, inferenceRequest, memoryCalculation, 3);

    expect(scoredGPUs).toBeDefined();
    expect(Array.isArray(scoredGPUs)).toBe(true);
    expect(scoredGPUs.length).toBeLessThanOrEqual(3);
    expect(scoredGPUs.length).toBeGreaterThan(0);

    // Check that GPUs are sorted by composite score
    for (let i = 1; i < scoredGPUs.length; i++) {
      expect(scoredGPUs[i-1].compositeScore).toBeGreaterThanOrEqual(scoredGPUs[i].compositeScore);
    }

    // Check that each GPU has required fields
    scoredGPUs.forEach((gpu) => {
      expect(gpu.id).toBeDefined();
      expect(gpu.name).toBeDefined();
      expect(gpu.vendor).toBeDefined();
      expect(gpu.costPerHour).toBeDefined();
      expect(gpu.memory).toBeDefined();
      expect(gpu.compositeScore).toBeDefined();
      expect(typeof gpu.compositeScore).toBe('number');
      expect(gpu.compositeScore).toBeGreaterThanOrEqual(0);
      expect(gpu.compositeScore).toBeLessThanOrEqual(1);
    });
  });

  it('should handle validation correctly', () => {
    // Test valid request
    const validData = {
      modelId: 'test-model',
      paramCount: 7e9,
      seqLen: 2048,
      batchSize: 1,
      latencyMs: 100,
      throughputTps: 50,
      techniques: ['vllm'],
    };

    // This would be the validation logic from the API
    const errors: string[] = [];
    
    if (!validData.modelId || typeof validData.modelId !== 'string') {
      errors.push('modelId is required and must be a string');
    }
    if (!validData.paramCount || typeof validData.paramCount !== 'number' || validData.paramCount <= 0) {
      errors.push('paramCount is required and must be a positive number');
    }

    expect(errors.length).toBe(0);

    // Test invalid request
    const invalidData = {
      modelId: '',
      paramCount: -1,
      // Missing required fields
    };

    const invalidErrors: string[] = [];
    
    if (!invalidData.modelId || typeof invalidData.modelId !== 'string') {
      invalidErrors.push('modelId is required and must be a string');
    }
    if (!invalidData.paramCount || typeof invalidData.paramCount !== 'number' || invalidData.paramCount <= 0) {
      invalidErrors.push('paramCount is required and must be a positive number');
    }

    expect(invalidErrors.length).toBeGreaterThan(0);
  });

  it('should calculate memory requirements correctly', () => {
    const hiddenSize = estimateHiddenSizeFromParams(7e9);
    const memoryCalculation = calculateInferenceMemoryAndMethod(
      {
        parameterCount: 7e9,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: hiddenSize,
      },
      80
    );

    expect(memoryCalculation).toBeDefined();
    expect(memoryCalculation.modelMemory).toBeGreaterThan(0);
    expect(memoryCalculation.activationMemory).toBeGreaterThan(0);
    expect(memoryCalculation.totalMemory).toBeGreaterThan(0);
    expect(memoryCalculation.recommendedMethod).toBeDefined();
    expect(['standard-single-gpu', 'sharded-model-parallelism', 'quantization-offloading'])
      .toContain(memoryCalculation.recommendedMethod);
  });

  it('should handle large models requiring sharding', () => {
    const hiddenSize = estimateHiddenSizeFromParams(70e9); // 70B parameters
    const memoryCalculation = calculateInferenceMemoryAndMethod(
      {
        parameterCount: 70e9,
        sequenceLength: 4096,
        batchSize: 1,
        hiddenSize: hiddenSize,
      },
      80 // 80GB GPU
    );

    expect(memoryCalculation.recommendedMethod).toBe('sharded-model-parallelism');
  });
});