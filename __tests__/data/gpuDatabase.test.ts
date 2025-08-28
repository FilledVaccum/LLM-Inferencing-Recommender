import {
  GPU_DATABASE,
  getGPUById,
  getGPUsByVendor,
  getGPUsByAvailability,
  getGPUsBySupportedTechniques,
  getGPUsByMemoryRange,
  getGPUsByCostRange,
  getAllAWSInstanceTypes,
  getGPURecommendationsByMemory,
  GPU_DATABASE_STATS,
} from '../../src/data/gpuDatabase';
import { GPUSpec, OptimizationTechnique } from '../../src/types';

describe('GPU Database', () => {
  describe('GPU_DATABASE', () => {
    it('should contain GPU entries', () => {
      expect(GPU_DATABASE.length).toBeGreaterThan(0);
    });

    it('should have valid GPU entries with required fields', () => {
      GPU_DATABASE.forEach(gpu => {
        expect(gpu).toHaveProperty('id');
        expect(gpu).toHaveProperty('name');
        expect(gpu).toHaveProperty('vendor');
        expect(gpu).toHaveProperty('memory');
        expect(gpu).toHaveProperty('memoryBandwidth');
        expect(gpu).toHaveProperty('fp16Tflops');
        expect(gpu).toHaveProperty('int8Tflops');
        expect(gpu).toHaveProperty('costPerHour');
        expect(gpu).toHaveProperty('availability');
        expect(gpu).toHaveProperty('awsInstanceTypes');
        expect(gpu).toHaveProperty('optimizationSupport');
        
        // Validate data types and ranges
        expect(typeof gpu.id).toBe('string');
        expect(typeof gpu.name).toBe('string');
        expect(['NVIDIA', 'AMD', 'AWS', 'Google']).toContain(gpu.vendor);
        expect(gpu.memory).toBeGreaterThan(0);
        expect(gpu.memoryBandwidth).toBeGreaterThan(0);
        expect(gpu.fp16Tflops).toBeGreaterThan(0);
        expect(gpu.int8Tflops).toBeGreaterThan(0);
        expect(gpu.costPerHour).toBeGreaterThanOrEqual(0);
        expect(['cloud', 'on-premise', 'both']).toContain(gpu.availability);
        expect(Array.isArray(gpu.awsInstanceTypes)).toBe(true);
        expect(Array.isArray(gpu.optimizationSupport)).toBe(true);
      });
    });

    it('should have unique GPU IDs', () => {
      const ids = GPU_DATABASE.map(gpu => gpu.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('should include major GPU vendors', () => {
      const vendors = new Set(GPU_DATABASE.map(gpu => gpu.vendor));
      expect(vendors.has('NVIDIA')).toBe(true);
      expect(vendors.has('AWS')).toBe(true);
      expect(vendors.has('AMD')).toBe(true);
    });

    it('should include both cloud and on-premise options', () => {
      const availabilities = new Set(GPU_DATABASE.map(gpu => gpu.availability));
      expect(availabilities.has('cloud')).toBe(true);
      expect(availabilities.has('on-premise')).toBe(true);
    });
  });

  describe('getGPUById', () => {
    it('should return GPU for valid ID', () => {
      const gpu = getGPUById('nvidia-a100-40gb');
      expect(gpu).toBeDefined();
      expect(gpu?.name).toBe('NVIDIA A100 40GB');
      expect(gpu?.vendor).toBe('NVIDIA');
    });

    it('should return undefined for invalid ID', () => {
      const gpu = getGPUById('non-existent-gpu');
      expect(gpu).toBeUndefined();
    });
  });

  describe('getGPUsByVendor', () => {
    it('should return NVIDIA GPUs', () => {
      const nvidiaGPUs = getGPUsByVendor('NVIDIA');
      expect(nvidiaGPUs.length).toBeGreaterThan(0);
      nvidiaGPUs.forEach(gpu => {
        expect(gpu.vendor).toBe('NVIDIA');
      });
    });

    it('should return AWS GPUs', () => {
      const awsGPUs = getGPUsByVendor('AWS');
      expect(awsGPUs.length).toBeGreaterThan(0);
      awsGPUs.forEach(gpu => {
        expect(gpu.vendor).toBe('AWS');
      });
    });

    it('should return AMD GPUs', () => {
      const amdGPUs = getGPUsByVendor('AMD');
      expect(amdGPUs.length).toBeGreaterThan(0);
      amdGPUs.forEach(gpu => {
        expect(gpu.vendor).toBe('AMD');
      });
    });

    it('should return empty array for non-existent vendor', () => {
      const gpus = getGPUsByVendor('NonExistent' as any);
      expect(gpus).toHaveLength(0);
    });
  });

  describe('getGPUsByAvailability', () => {
    it('should return cloud GPUs', () => {
      const cloudGPUs = getGPUsByAvailability('cloud');
      expect(cloudGPUs.length).toBeGreaterThan(0);
      cloudGPUs.forEach(gpu => {
        expect(gpu.availability).toBe('cloud');
      });
    });

    it('should return on-premise GPUs', () => {
      const onPremiseGPUs = getGPUsByAvailability('on-premise');
      expect(onPremiseGPUs.length).toBeGreaterThan(0);
      onPremiseGPUs.forEach(gpu => {
        expect(gpu.availability).toBe('on-premise');
      });
    });
  });

  describe('getGPUsBySupportedTechniques', () => {
    it('should return GPUs supporting vLLM', () => {
      const vllmGPUs = getGPUsBySupportedTechniques(['vllm']);
      expect(vllmGPUs.length).toBeGreaterThan(0);
      vllmGPUs.forEach(gpu => {
        expect(gpu.optimizationSupport).toContain('vllm');
      });
    });

    it('should return GPUs supporting quantization', () => {
      const quantGPUs = getGPUsBySupportedTechniques(['quantization']);
      expect(quantGPUs.length).toBeGreaterThan(0);
      quantGPUs.forEach(gpu => {
        expect(gpu.optimizationSupport).toContain('quantization');
      });
    });

    it('should return GPUs supporting multiple techniques', () => {
      const multiTechGPUs = getGPUsBySupportedTechniques(['vllm', 'tensor-parallel']);
      expect(multiTechGPUs.length).toBeGreaterThan(0);
      multiTechGPUs.forEach(gpu => {
        const hasVllm = gpu.optimizationSupport.includes('vllm');
        const hasTensorParallel = gpu.optimizationSupport.includes('tensor-parallel');
        expect(hasVllm || hasTensorParallel).toBe(true);
      });
    });

    it('should return empty array for unsupported techniques', () => {
      const gpus = getGPUsBySupportedTechniques(['non-existent-technique' as OptimizationTechnique]);
      expect(gpus).toHaveLength(0);
    });
  });

  describe('getGPUsByMemoryRange', () => {
    it('should return GPUs with at least minimum memory', () => {
      const minMemory = 32;
      const gpus = getGPUsByMemoryRange(minMemory);
      expect(gpus.length).toBeGreaterThan(0);
      gpus.forEach(gpu => {
        expect(gpu.memory).toBeGreaterThanOrEqual(minMemory);
      });
    });

    it('should return GPUs within memory range', () => {
      const minMemory = 16;
      const maxMemory = 40;
      const gpus = getGPUsByMemoryRange(minMemory, maxMemory);
      expect(gpus.length).toBeGreaterThan(0);
      gpus.forEach(gpu => {
        expect(gpu.memory).toBeGreaterThanOrEqual(minMemory);
        expect(gpu.memory).toBeLessThanOrEqual(maxMemory);
      });
    });

    it('should return empty array for impossible memory range', () => {
      const gpus = getGPUsByMemoryRange(10000); // Impossibly high memory
      expect(gpus).toHaveLength(0);
    });
  });

  describe('getGPUsByCostRange', () => {
    it('should return GPUs within cost range', () => {
      const maxCost = 5.0;
      const gpus = getGPUsByCostRange(maxCost);
      expect(gpus.length).toBeGreaterThan(0);
      gpus.forEach(gpu => {
        expect(gpu.costPerHour).toBeLessThanOrEqual(maxCost);
        expect(gpu.costPerHour).toBeGreaterThan(0); // Excludes on-premise GPUs with 0 cost
      });
    });

    it('should exclude on-premise GPUs with zero cost', () => {
      const maxCost = 100.0;
      const gpus = getGPUsByCostRange(maxCost);
      gpus.forEach(gpu => {
        expect(gpu.costPerHour).toBeGreaterThan(0);
      });
    });

    it('should return empty array for very low cost range', () => {
      const gpus = getGPUsByCostRange(0.1); // Very low cost
      expect(gpus).toHaveLength(0);
    });
  });

  describe('getAllAWSInstanceTypes', () => {
    it('should return array of AWS instance types', () => {
      const instanceTypes = getAllAWSInstanceTypes();
      expect(Array.isArray(instanceTypes)).toBe(true);
      expect(instanceTypes.length).toBeGreaterThan(0);
    });

    it('should return unique instance types', () => {
      const instanceTypes = getAllAWSInstanceTypes();
      const uniqueTypes = new Set(instanceTypes);
      expect(uniqueTypes.size).toBe(instanceTypes.length);
    });

    it('should return sorted instance types', () => {
      const instanceTypes = getAllAWSInstanceTypes();
      const sortedTypes = [...instanceTypes].sort();
      expect(instanceTypes).toEqual(sortedTypes);
    });

    it('should include common AWS instance types', () => {
      const instanceTypes = getAllAWSInstanceTypes();
      expect(instanceTypes.some(type => type.startsWith('p4d'))).toBe(true);
      expect(instanceTypes.some(type => type.startsWith('p5'))).toBe(true);
      expect(instanceTypes.some(type => type.startsWith('g4dn'))).toBe(true);
    });
  });

  describe('getGPURecommendationsByMemory', () => {
    it('should return GPUs with sufficient memory', () => {
      const requiredMemory = 20; // 20GB
      const recommendations = getGPURecommendationsByMemory(requiredMemory);
      
      expect(recommendations.length).toBeGreaterThan(0);
      recommendations.forEach(gpu => {
        // Should have at least 20% buffer (20GB * 1.2 = 24GB)
        expect(gpu.memory).toBeGreaterThanOrEqual(24);
      });
    });

    it('should sort by cost efficiency', () => {
      const requiredMemory = 10; // 10GB
      const recommendations = getGPURecommendationsByMemory(requiredMemory);
      
      if (recommendations.length > 1) {
        // Check that cost-efficient GPUs come first (higher TFLOPS per dollar)
        for (let i = 0; i < recommendations.length - 1; i++) {
          const current = recommendations[i];
          const next = recommendations[i + 1];
          
          if (current.costPerHour > 0 && next.costPerHour > 0) {
            const currentEfficiency = current.fp16Tflops / current.costPerHour;
            const nextEfficiency = next.fp16Tflops / next.costPerHour;
            expect(currentEfficiency).toBeGreaterThanOrEqual(nextEfficiency);
          }
        }
      }
    });

    it('should handle very high memory requirements', () => {
      const requiredMemory = 500; // 500GB
      const recommendations = getGPURecommendationsByMemory(requiredMemory);
      
      // Should return high-memory GPUs or empty array
      recommendations.forEach(gpu => {
        expect(gpu.memory).toBeGreaterThanOrEqual(600); // 500 * 1.2
      });
    });
  });

  describe('GPU_DATABASE_STATS', () => {
    it('should have correct total GPU count', () => {
      expect(GPU_DATABASE_STATS.totalGPUs).toBe(GPU_DATABASE.length);
    });

    it('should list all vendors', () => {
      const actualVendors = new Set(GPU_DATABASE.map(gpu => gpu.vendor));
      expect(GPU_DATABASE_STATS.vendors).toEqual(expect.arrayContaining([...actualVendors]));
    });

    it('should list all availability types', () => {
      const actualAvailability = new Set(GPU_DATABASE.map(gpu => gpu.availability));
      expect(GPU_DATABASE_STATS.availabilityTypes).toEqual(expect.arrayContaining([...actualAvailability]));
    });

    it('should have correct memory range', () => {
      const actualMin = Math.min(...GPU_DATABASE.map(gpu => gpu.memory));
      const actualMax = Math.max(...GPU_DATABASE.map(gpu => gpu.memory));
      
      expect(GPU_DATABASE_STATS.memoryRange.min).toBe(actualMin);
      expect(GPU_DATABASE_STATS.memoryRange.max).toBe(actualMax);
    });

    it('should have correct cost range', () => {
      const paidGPUs = GPU_DATABASE.filter(gpu => gpu.costPerHour > 0);
      const actualMin = Math.min(...paidGPUs.map(gpu => gpu.costPerHour));
      const actualMax = Math.max(...GPU_DATABASE.map(gpu => gpu.costPerHour));
      
      expect(GPU_DATABASE_STATS.costRange.min).toBe(actualMin);
      expect(GPU_DATABASE_STATS.costRange.max).toBe(actualMax);
    });

    it('should list all supported techniques', () => {
      const actualTechniques = new Set(GPU_DATABASE.flatMap(gpu => gpu.optimizationSupport));
      expect(GPU_DATABASE_STATS.supportedTechniques).toEqual(expect.arrayContaining([...actualTechniques]));
    });
  });

  describe('Data integrity', () => {
    it('should have consistent int8 TFLOPS (should be ~2x fp16)', () => {
      GPU_DATABASE.forEach(gpu => {
        // INT8 should generally be about 2x FP16 performance
        const ratio = gpu.int8Tflops / gpu.fp16Tflops;
        expect(ratio).toBeGreaterThanOrEqual(1.5);
        expect(ratio).toBeLessThanOrEqual(3.0);
      });
    });

    it('should have reasonable memory bandwidth for memory size', () => {
      GPU_DATABASE.forEach(gpu => {
        // Memory bandwidth should be reasonable relative to memory size
        const bandwidthPerGB = gpu.memoryBandwidth / gpu.memory;
        expect(bandwidthPerGB).toBeGreaterThan(5); // At least 5 GB/s per GB of memory
        expect(bandwidthPerGB).toBeLessThan(200); // Not more than 200 GB/s per GB
      });
    });

    it('should have AWS instance types for cloud GPUs with cost > 0', () => {
      const cloudGPUsWithCost = GPU_DATABASE.filter(gpu => 
        gpu.availability === 'cloud' && gpu.costPerHour > 0
      );
      
      cloudGPUsWithCost.forEach(gpu => {
        expect(gpu.awsInstanceTypes).toBeDefined();
        expect(gpu.awsInstanceTypes!.length).toBeGreaterThan(0);
      });
    });

    it('should have optimization support for all GPUs', () => {
      GPU_DATABASE.forEach(gpu => {
        expect(gpu.optimizationSupport.length).toBeGreaterThan(0);
      });
    });
  });
});