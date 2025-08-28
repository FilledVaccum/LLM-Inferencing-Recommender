import {
  calculateInferenceMemoryAndMethod,
  calculateModelMemory,
  calculateActivationMemory,
  calculateBufferMemory,
  determineInferenceMethod,
  validateMemoryCalculationInput,
  estimateHiddenSizeFromParams,
  memoryConverter,
  MEMORY_CONSTANTS,
  MemoryCalculationInput,
} from '../../src/utils/memoryCalculator';

describe('Memory Calculator', () => {
  describe('validateMemoryCalculationInput', () => {
    it('should validate correct inputs', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000, // 7B
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };
      
      const result = validateMemoryCalculationInput(input);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject negative parameter count', () => {
      const input: MemoryCalculationInput = {
        parameterCount: -1,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };
      
      const result = validateMemoryCalculationInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Parameter count must be a positive integer');
    });

    it('should reject zero sequence length', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 0,
        batchSize: 1,
        hiddenSize: 4096,
      };
      
      const result = validateMemoryCalculationInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Sequence length must be a positive integer');
    });

    it('should reject unreasonably large values', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 2e12, // 2T parameters
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };
      
      const result = validateMemoryCalculationInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Parameter count seems unreasonably large (> 1T parameters)');
    });
  });

  describe('calculateModelMemory', () => {
    it('should calculate model memory correctly for FP16', () => {
      const paramCount = 7000000000; // 7B parameters
      const memory = calculateModelMemory(paramCount, MEMORY_CONSTANTS.FP16_BYTES_PER_PARAM);
      
      // 7B * 2 bytes = 14GB
      expect(memory).toBe(14000000000);
    });

    it('should calculate model memory correctly for INT8', () => {
      const paramCount = 7000000000; // 7B parameters
      const memory = calculateModelMemory(paramCount, MEMORY_CONSTANTS.INT8_BYTES_PER_PARAM);
      
      // 7B * 1 byte = 7GB
      expect(memory).toBe(7000000000);
    });

    it('should use default FP16 when bytes per parameter not specified', () => {
      const paramCount = 1000000000; // 1B parameters
      const memory = calculateModelMemory(paramCount);
      
      // 1B * 2 bytes = 2GB
      expect(memory).toBe(2000000000);
    });
  });

  describe('calculateActivationMemory', () => {
    it('should calculate activation memory correctly', () => {
      const batchSize = 1;
      const sequenceLength = 2048;
      const hiddenSize = 4096;
      
      const memory = calculateActivationMemory(batchSize, sequenceLength, hiddenSize);
      
      // 1 * 1 * 2048 * 4096 * 2 = 16,777,216 bytes
      expect(memory).toBe(16777216);
    });

    it('should scale with batch size', () => {
      const batchSize1 = 1;
      const batchSize4 = 4;
      const sequenceLength = 1024;
      const hiddenSize = 2048;
      
      const memory1 = calculateActivationMemory(batchSize1, sequenceLength, hiddenSize);
      const memory4 = calculateActivationMemory(batchSize4, sequenceLength, hiddenSize);
      
      expect(memory4).toBe(memory1 * 4);
    });
  });

  describe('calculateBufferMemory', () => {
    it('should calculate buffer memory as 10% of model memory', () => {
      const modelMemory = 14000000000; // 14GB
      const bufferMemory = calculateBufferMemory(modelMemory);
      
      // 10% of 14GB = 1.4GB
      expect(bufferMemory).toBe(1400000000);
    });

    it('should allow custom buffer ratio', () => {
      const modelMemory = 10000000000; // 10GB
      const customRatio = 0.2; // 20%
      const bufferMemory = calculateBufferMemory(modelMemory, customRatio);
      
      // 20% of 10GB = 2GB
      expect(bufferMemory).toBe(2000000000);
    });
  });

  describe('determineInferenceMethod', () => {
    it('should recommend sharded model parallelism when model exceeds GPU memory', () => {
      const modelMemory = 32 * (1024 ** 3); // 32GB in bytes
      const totalMemory = 40 * (1024 ** 3); // 40GB in bytes
      const gpuMemory = 24; // 24GB
      
      const method = determineInferenceMethod(modelMemory, totalMemory, gpuMemory);
      expect(method).toBe('sharded-model-parallelism');
    });

    it('should recommend quantization when total exceeds GPU but model fits', () => {
      const modelMemory = 20 * (1024 ** 3); // 20GB in bytes
      const totalMemory = 30 * (1024 ** 3); // 30GB in bytes
      const gpuMemory = 24; // 24GB
      
      const method = determineInferenceMethod(modelMemory, totalMemory, gpuMemory);
      expect(method).toBe('quantization-offloading');
    });

    it('should recommend standard single-GPU when everything fits', () => {
      const modelMemory = 14 * (1024 ** 3); // 14GB in bytes
      const totalMemory = 18 * (1024 ** 3); // 18GB in bytes
      const gpuMemory = 24; // 24GB
      
      const method = determineInferenceMethod(modelMemory, totalMemory, gpuMemory);
      expect(method).toBe('standard-single-gpu');
    });
  });

  describe('calculateInferenceMemoryAndMethod', () => {
    it('should calculate complete memory requirements for 7B model', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000, // 7B
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };
      const gpuMemory = 24; // 24GB GPU
      
      const result = calculateInferenceMemoryAndMethod(input, gpuMemory);
      
      // Model memory: 7B * 2 bytes = 14,000,000,000 bytes = ~13.04GB (binary)
      expect(result.modelMemory).toBeCloseTo(13.04, 1);
      
      // Activation memory: 1 * 2048 * 4096 * 2 bytes = 16,777,216 bytes ≈ 0.0156GB
      expect(result.activationMemory).toBeCloseTo(0.0156, 3);
      
      // Buffer memory: ~13.04GB * 0.1 = ~1.304GB
      expect(result.bufferMemory).toBeCloseTo(1.304, 2);
      
      // Total memory: ~14.36GB
      expect(result.totalMemory).toBeCloseTo(14.36, 1);
      
      // Should fit in 24GB GPU
      expect(result.recommendedMethod).toBe('standard-single-gpu');
    });

    it('should handle large models requiring sharding', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 70000000000, // 70B
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 8192,
      };
      const gpuMemory = 24; // 24GB GPU
      
      const result = calculateInferenceMemoryAndMethod(input, gpuMemory);
      
      // Model memory: 70B * 2 bytes = 140,000,000,000 bytes = ~130.39GB (binary)
      expect(result.modelMemory).toBeCloseTo(130.39, 1);
      
      // Should require sharding since model > GPU memory
      expect(result.recommendedMethod).toBe('sharded-model-parallelism');
    });

    it('should handle quantized models', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000, // 7B
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
        bytesPerParameter: MEMORY_CONSTANTS.INT8_BYTES_PER_PARAM,
      };
      const gpuMemory = 24; // 24GB GPU
      
      const result = calculateInferenceMemoryAndMethod(input, gpuMemory);
      
      // Model memory: 7B * 1 byte = 7,000,000,000 bytes = ~6.52GB (binary)
      expect(result.modelMemory).toBeCloseTo(6.52, 1);
      
      // Should easily fit in GPU
      expect(result.recommendedMethod).toBe('standard-single-gpu');
    });

    it('should throw error for invalid inputs', () => {
      const input: MemoryCalculationInput = {
        parameterCount: -1,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };
      const gpuMemory = 24;
      
      expect(() => calculateInferenceMemoryAndMethod(input, gpuMemory))
        .toThrow('Invalid input parameters');
    });

    it('should throw error for invalid GPU memory', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };
      const gpuMemory = -1;
      
      expect(() => calculateInferenceMemoryAndMethod(input, gpuMemory))
        .toThrow('GPU memory must be positive');
    });
  });

  describe('estimateHiddenSizeFromParams', () => {
    it('should estimate reasonable hidden size for small models', () => {
      const paramCount = 125000000; // 125M
      const hiddenSize = estimateHiddenSizeFromParams(paramCount);
      
      // Should be reasonable for a small model (~3953 for 125M params)
      expect(hiddenSize).toBeGreaterThan(3000);
      expect(hiddenSize).toBeLessThan(5000);
    });

    it('should estimate reasonable hidden size for large models', () => {
      const paramCount = 70000000000; // 70B
      const hiddenSize = estimateHiddenSizeFromParams(paramCount);
      
      // Should be reasonable for a large model (~132288 for 70B params)
      expect(hiddenSize).toBeGreaterThan(100000);
      expect(hiddenSize).toBeLessThan(150000);
    });
  });

  describe('memoryConverter', () => {
    it('should convert bytes to GB correctly', () => {
      const bytes = 1024 ** 3; // 1GB in bytes
      const gb = memoryConverter.bytesToGB(bytes);
      expect(gb).toBe(1);
    });

    it('should convert GB to bytes correctly', () => {
      const gb = 2;
      const bytes = memoryConverter.gbToBytes(gb);
      expect(bytes).toBe(2 * (1024 ** 3));
    });

    it('should convert bytes to MB correctly', () => {
      const bytes = 1024 ** 2; // 1MB in bytes
      const mb = memoryConverter.bytesToMB(bytes);
      expect(mb).toBe(1);
    });

    it('should convert MB to bytes correctly', () => {
      const mb = 512;
      const bytes = memoryConverter.mbToBytes(mb);
      expect(bytes).toBe(512 * (1024 ** 2));
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle very small models', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 1000000, // 1M parameters
        sequenceLength: 512,
        batchSize: 1,
        hiddenSize: 768,
      };
      const gpuMemory = 8;
      
      const result = calculateInferenceMemoryAndMethod(input, gpuMemory);
      
      expect(result.modelMemory).toBeGreaterThan(0);
      expect(result.totalMemory).toBeGreaterThan(result.modelMemory);
      expect(result.recommendedMethod).toBe('standard-single-gpu');
    });

    it('should handle large batch sizes', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000, // 7B
        sequenceLength: 1024,
        batchSize: 32, // Large batch
        hiddenSize: 4096,
      };
      const gpuMemory = 80; // Large GPU
      
      const result = calculateInferenceMemoryAndMethod(input, gpuMemory);
      
      // Activation memory should scale with batch size (32 * 1024 * 4096 * 2 = ~0.25GB)
      expect(result.activationMemory).toBeGreaterThan(0.2); // Should be significant
      expect(result.totalMemory).toBeGreaterThan(result.modelMemory + result.bufferMemory);
    });

    it('should handle edge case where total memory exactly equals GPU memory', () => {
      const modelMemory = 20 * (1024 ** 3); // 20GB
      const totalMemory = 24 * (1024 ** 3); // Exactly 24GB
      const gpuMemory = 24; // 24GB GPU
      
      const method = determineInferenceMethod(modelMemory, totalMemory, gpuMemory);
      expect(method).toBe('standard-single-gpu');
    });

    it('should handle various parameter combinations for different model sizes', () => {
      const testCases = [
        { params: 125000000, seqLen: 512, batchSize: 1, hiddenSize: 768, expectedMethod: 'standard-single-gpu' },
        { params: 1300000000, seqLen: 2048, batchSize: 4, hiddenSize: 2048, expectedMethod: 'standard-single-gpu' },
        { params: 13000000000, seqLen: 2048, batchSize: 1, hiddenSize: 5120, expectedMethod: 'sharded-model-parallelism' }, // 13B model exceeds 24GB
        { params: 70000000000, seqLen: 2048, batchSize: 1, hiddenSize: 8192, expectedMethod: 'sharded-model-parallelism' },
      ];

      testCases.forEach(({ params, seqLen, batchSize, hiddenSize, expectedMethod }) => {
        const input: MemoryCalculationInput = {
          parameterCount: params,
          sequenceLength: seqLen,
          batchSize: batchSize,
          hiddenSize: hiddenSize,
        };
        const result = calculateInferenceMemoryAndMethod(input, 24);
        expect(result.recommendedMethod).toBe(expectedMethod);
        
        // Verify memory calculations are reasonable
        expect(result.modelMemory).toBeGreaterThan(0);
        expect(result.activationMemory).toBeGreaterThan(0);
        expect(result.bufferMemory).toBeGreaterThan(0);
        expect(result.totalMemory).toBeGreaterThan(result.modelMemory);
      });
    });

    it('should handle different precision types correctly', () => {
      const baseInput: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };

      // Test FP16
      const fp16Result = calculateInferenceMemoryAndMethod(
        { ...baseInput, bytesPerParameter: MEMORY_CONSTANTS.FP16_BYTES_PER_PARAM },
        24
      );

      // Test INT8
      const int8Result = calculateInferenceMemoryAndMethod(
        { ...baseInput, bytesPerParameter: MEMORY_CONSTANTS.INT8_BYTES_PER_PARAM },
        24
      );

      // Test FP32
      const fp32Result = calculateInferenceMemoryAndMethod(
        { ...baseInput, bytesPerParameter: MEMORY_CONSTANTS.FP32_BYTES_PER_PARAM },
        24
      );

      expect(int8Result.modelMemory).toBeLessThan(fp16Result.modelMemory);
      expect(fp16Result.modelMemory).toBeLessThan(fp32Result.modelMemory);
      expect(int8Result.totalMemory).toBeLessThan(fp16Result.totalMemory);
      expect(fp16Result.totalMemory).toBeLessThan(fp32Result.totalMemory);
    });

    it('should handle extreme sequence lengths', () => {
      const shortSeqInput: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 128, // Very short
        batchSize: 1,
        hiddenSize: 4096,
      };

      const longSeqInput: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 32768, // Very long
        batchSize: 1,
        hiddenSize: 4096,
      };

      const shortResult = calculateInferenceMemoryAndMethod(shortSeqInput, 24);
      const longResult = calculateInferenceMemoryAndMethod(longSeqInput, 80);

      expect(shortResult.activationMemory).toBeLessThan(longResult.activationMemory);
      expect(shortResult.totalMemory).toBeLessThan(longResult.totalMemory);
    });

    it('should handle custom buffer ratios', () => {
      const modelMemory = 10000000000; // 10GB
      const standardBuffer = calculateBufferMemory(modelMemory);
      const customBuffer = calculateBufferMemory(modelMemory, 0.2); // 20%

      expect(standardBuffer).toBe(1000000000); // 10% of 10GB
      expect(customBuffer).toBe(2000000000); // 20% of 10GB
    });

    it('should validate boundary conditions for GPU memory', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };

      // Test with very small GPU memory
      const smallGpuResult = calculateInferenceMemoryAndMethod(input, 1);
      expect(smallGpuResult.recommendedMethod).toBe('sharded-model-parallelism');

      // Test with very large GPU memory
      const largeGpuResult = calculateInferenceMemoryAndMethod(input, 1000);
      expect(largeGpuResult.recommendedMethod).toBe('standard-single-gpu');
    });

    it('should handle floating point precision in calculations', () => {
      const input: MemoryCalculationInput = {
        parameterCount: 7000000000,
        sequenceLength: 2048,
        batchSize: 1,
        hiddenSize: 4096,
      };

      const result = calculateInferenceMemoryAndMethod(input, 24);
      
      // Check that results are properly rounded and don't have floating point errors
      expect(Number.isFinite(result.modelMemory)).toBe(true);
      expect(Number.isFinite(result.activationMemory)).toBe(true);
      expect(Number.isFinite(result.bufferMemory)).toBe(true);
      expect(Number.isFinite(result.totalMemory)).toBe(true);
    });
  });
});