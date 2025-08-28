import { GPUSpec, OptimizationTechnique } from '../types';

/**
 * Comprehensive GPU database with NVIDIA, AMD, and AWS options
 * Includes costs, performance metrics, and AWS instance mappings
 * Data sourced from official specifications and Vantage.sh pricing (updated August 2025)
 * Pricing reflects US-East-1 region on-demand rates
 */
export const GPU_DATABASE: GPUSpec[] = [
  // NVIDIA A100 Series
  {
    id: 'nvidia-a100-40gb',
    name: 'NVIDIA A100 40GB',
    vendor: 'NVIDIA',
    memory: 40,
    memoryBandwidth: 1555, // GB/s
    fp16Tflops: 312,
    int8Tflops: 624,
    costPerHour: 3.0192, // p4d.24xlarge (40GB per GPU)
    availability: 'cloud',
    awsInstanceTypes: ['p4d.24xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention', 'deepspeed'],
  },
  {
    id: 'nvidia-a100-80gb',
    name: 'NVIDIA A100 80GB',
    vendor: 'NVIDIA',
    memory: 80,
    memoryBandwidth: 2039, // GB/s
    fp16Tflops: 312,
    int8Tflops: 624,
    costPerHour: 3.7740, // p4de.24xlarge (80GB per GPU)
    availability: 'cloud',
    awsInstanceTypes: ['p4de.24xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention', 'deepspeed'],
  },

  // NVIDIA H100 Series
  {
    id: 'nvidia-h100-80gb',
    name: 'NVIDIA H100 80GB',
    vendor: 'NVIDIA',
    memory: 80,
    memoryBandwidth: 3350, // GB/s
    fp16Tflops: 989,
    int8Tflops: 1979,
    costPerHour: 7.568, // p5.48xlarge (80GB per GPU)
    availability: 'cloud',
    awsInstanceTypes: ['p5.48xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention', 'deepspeed'],
  },
  {
    id: 'nvidia-h200-141gb',
    name: 'NVIDIA H200 141GB',
    vendor: 'NVIDIA',
    memory: 141,
    memoryBandwidth: 4800, // GB/s
    fp16Tflops: 1979,
    int8Tflops: 3958,
    costPerHour: 7.912, // p5en.48xlarge (141GB per GPU)
    availability: 'cloud',
    awsInstanceTypes: ['p5en.48xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention', 'deepspeed'],
  },

  // NVIDIA V100 Series
  {
    id: 'nvidia-v100-16gb',
    name: 'NVIDIA V100 16GB',
    vendor: 'NVIDIA',
    memory: 16,
    memoryBandwidth: 900, // GB/s
    fp16Tflops: 125,
    int8Tflops: 250,
    costPerHour: 3.259, // p3.2xlarge
    availability: 'cloud',
    awsInstanceTypes: ['p3.2xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'deepspeed'],
  },
  {
    id: 'nvidia-v100-32gb',
    name: 'NVIDIA V100 32GB',
    vendor: 'NVIDIA',
    memory: 32,
    memoryBandwidth: 900, // GB/s
    fp16Tflops: 125,
    int8Tflops: 250,
    costPerHour: 3.901, // p3dn.24xlarge (32GB per GPU)
    availability: 'cloud',
    awsInstanceTypes: ['p3dn.24xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'deepspeed'],
  },

  // NVIDIA T4 Series
  {
    id: 'nvidia-t4-16gb',
    name: 'NVIDIA T4 16GB',
    vendor: 'NVIDIA',
    memory: 16,
    memoryBandwidth: 320, // GB/s
    fp16Tflops: 65,
    int8Tflops: 130,
    costPerHour: 0.558, // g4dn.xlarge
    availability: 'cloud',
    awsInstanceTypes: ['g4dn.xlarge', 'g4dn.2xlarge', 'g4dn.4xlarge', 'g4dn.8xlarge', 'g4dn.12xlarge', 'g4dn.16xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'onnx-runtime'],
  },

  // NVIDIA RTX Series (for on-premise)
  {
    id: 'nvidia-rtx-4090',
    name: 'NVIDIA RTX 4090',
    vendor: 'NVIDIA',
    memory: 24,
    memoryBandwidth: 1008, // GB/s
    fp16Tflops: 165,
    int8Tflops: 330,
    costPerHour: 0, // On-premise cost varies
    availability: 'on-premise',
    awsInstanceTypes: [],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention'],
  },
  {
    id: 'nvidia-rtx-3090',
    name: 'NVIDIA RTX 3090',
    vendor: 'NVIDIA',
    memory: 24,
    memoryBandwidth: 936, // GB/s
    fp16Tflops: 71,
    int8Tflops: 142,
    costPerHour: 0, // On-premise cost varies
    availability: 'on-premise',
    awsInstanceTypes: [],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel'],
  },

  // AWS Inferentia Series
  {
    id: 'aws-inferentia-inf2-xlarge',
    name: 'AWS Inferentia2 (inf2.xlarge)',
    vendor: 'AWS',
    memory: 32,
    memoryBandwidth: 820, // GB/s
    fp16Tflops: 190,
    int8Tflops: 380,
    costPerHour: 0.834, // inf2.xlarge
    availability: 'cloud',
    awsInstanceTypes: ['inf2.xlarge'],
    optimizationSupport: ['quantization', 'onnx-runtime'],
  },
  {
    id: 'aws-inferentia-inf2-8xlarge',
    name: 'AWS Inferentia2 (inf2.8xlarge)',
    vendor: 'AWS',
    memory: 32,
    memoryBandwidth: 820, // GB/s
    fp16Tflops: 190,
    int8Tflops: 380,
    costPerHour: 2.1647, // inf2.8xlarge
    availability: 'cloud',
    awsInstanceTypes: ['inf2.8xlarge'],
    optimizationSupport: ['quantization', 'onnx-runtime'],
  },
  {
    id: 'aws-inferentia-inf2-24xlarge',
    name: 'AWS Inferentia2 (inf2.24xlarge)',
    vendor: 'AWS',
    memory: 192,
    memoryBandwidth: 4920, // GB/s
    fp16Tflops: 1140,
    int8Tflops: 2280,
    costPerHour: 6.4906, // inf2.24xlarge
    availability: 'cloud',
    awsInstanceTypes: ['inf2.24xlarge'],
    optimizationSupport: ['quantization', 'onnx-runtime'],
  },
  {
    id: 'aws-inferentia-inf2-48xlarge',
    name: 'AWS Inferentia2 (inf2.48xlarge)',
    vendor: 'AWS',
    memory: 384,
    memoryBandwidth: 9840, // GB/s
    fp16Tflops: 2280,
    int8Tflops: 4560,
    costPerHour: 14.2794, // inf2.48xlarge
    availability: 'cloud',
    awsInstanceTypes: ['inf2.48xlarge'],
    optimizationSupport: ['quantization', 'onnx-runtime'],
  },

  // AWS Trainium Series
  {
    id: 'aws-trainium-trn1-2xlarge',
    name: 'AWS Trainium (trn1.2xlarge)',
    vendor: 'AWS',
    memory: 32,
    memoryBandwidth: 820, // GB/s
    fp16Tflops: 210,
    int8Tflops: 420,
    costPerHour: 1.3438, // trn1.2xlarge
    availability: 'cloud',
    awsInstanceTypes: ['trn1.2xlarge'],
    optimizationSupport: ['quantization', 'tensor-parallel'],
  },
  {
    id: 'aws-trainium-trn1-32xlarge',
    name: 'AWS Trainium (trn1.32xlarge)',
    vendor: 'AWS',
    memory: 512,
    memoryBandwidth: 13120, // GB/s
    fp16Tflops: 3360,
    int8Tflops: 6720,
    costPerHour: 23.65, // trn1.32xlarge
    availability: 'cloud',
    awsInstanceTypes: ['trn1.32xlarge'],
    optimizationSupport: ['quantization', 'tensor-parallel'],
  },

  // AMD MI Series
  {
    id: 'amd-mi250x',
    name: 'AMD Instinct MI250X',
    vendor: 'AMD',
    memory: 128,
    memoryBandwidth: 3277, // GB/s
    fp16Tflops: 383,
    int8Tflops: 766,
    costPerHour: 0, // Not widely available on AWS yet
    availability: 'on-premise',
    awsInstanceTypes: [],
    optimizationSupport: ['quantization', 'tensor-parallel'],
  },
  {
    id: 'amd-mi300x',
    name: 'AMD Instinct MI300X',
    vendor: 'AMD',
    memory: 192,
    memoryBandwidth: 5300, // GB/s
    fp16Tflops: 1307,
    int8Tflops: 2614,
    costPerHour: 0, // Not widely available on AWS yet
    availability: 'on-premise',
    awsInstanceTypes: [],
    optimizationSupport: ['quantization', 'tensor-parallel', 'flash-attention'],
  },

  // Google TPU (for comparison)
  {
    id: 'google-tpu-v4',
    name: 'Google TPU v4',
    vendor: 'Google',
    memory: 32,
    memoryBandwidth: 1200, // GB/s
    fp16Tflops: 275,
    int8Tflops: 550,
    costPerHour: 0, // Not available on AWS
    availability: 'cloud',
    awsInstanceTypes: [],
    optimizationSupport: ['quantization'],
  },

  // NVIDIA L4 Series
  {
    id: 'nvidia-l4-24gb',
    name: 'NVIDIA L4 24GB',
    vendor: 'NVIDIA',
    memory: 24,
    memoryBandwidth: 300, // GB/s
    fp16Tflops: 60,
    int8Tflops: 120,
    costPerHour: 0.8853, // g6.xlarge
    availability: 'cloud',
    awsInstanceTypes: ['g6.xlarge', 'g6.2xlarge', 'g6.4xlarge', 'g6.8xlarge', 'g6.12xlarge', 'g6.16xlarge', 'g6.24xlarge', 'g6.48xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'onnx-runtime'],
  },

  // NVIDIA A10G Series
  {
    id: 'nvidia-a10g-24gb',
    name: 'NVIDIA A10G 24GB',
    vendor: 'NVIDIA',
    memory: 24,
    memoryBandwidth: 600, // GB/s
    fp16Tflops: 125,
    int8Tflops: 250,
    costPerHour: 1.006, // g5.xlarge
    availability: 'cloud',
    awsInstanceTypes: ['g5.xlarge', 'g5.2xlarge', 'g5.4xlarge', 'g5.8xlarge', 'g5.12xlarge', 'g5.16xlarge', 'g5.24xlarge', 'g5.48xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention'],
  },

  // NVIDIA L40S Series
  {
    id: 'nvidia-l40s-48gb',
    name: 'NVIDIA L40S 48GB',
    vendor: 'NVIDIA',
    memory: 48,
    memoryBandwidth: 864, // GB/s
    fp16Tflops: 362,
    int8Tflops: 724,
    costPerHour: 2.0471, // g6e.xlarge
    availability: 'cloud',
    awsInstanceTypes: ['g6e.xlarge', 'g6e.2xlarge', 'g6e.4xlarge', 'g6e.8xlarge', 'g6e.12xlarge', 'g6e.16xlarge', 'g6e.24xlarge', 'g6e.48xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention'],
  },

  // NVIDIA B200 Series (Latest)
  {
    id: 'nvidia-b200-180gb',
    name: 'NVIDIA B200 180GB',
    vendor: 'NVIDIA',
    memory: 180,
    memoryBandwidth: 8000, // GB/s
    fp16Tflops: 2500,
    int8Tflops: 5000,
    costPerHour: 14.2416, // p6-b200.48xlarge (180GB per GPU)
    availability: 'cloud',
    awsInstanceTypes: ['p6-b200.48xlarge'],
    optimizationSupport: ['vllm', 'quantization', 'tensor-parallel', 'flash-attention', 'deepspeed'],
  },
];

/**
 * Get GPU by ID
 */
export function getGPUById(id: string): GPUSpec | undefined {
  return GPU_DATABASE.find(gpu => gpu.id === id);
}

/**
 * Get GPUs by vendor
 */
export function getGPUsByVendor(vendor: GPUSpec['vendor']): GPUSpec[] {
  return GPU_DATABASE.filter(gpu => gpu.vendor === vendor);
}

/**
 * Get GPUs by availability
 */
export function getGPUsByAvailability(availability: GPUSpec['availability']): GPUSpec[] {
  return GPU_DATABASE.filter(gpu => gpu.availability === availability);
}

/**
 * Get GPUs that support specific optimization techniques
 */
export function getGPUsBySupportedTechniques(techniques: OptimizationTechnique[]): GPUSpec[] {
  return GPU_DATABASE.filter(gpu =>
    techniques.some(technique => gpu.optimizationSupport.includes(technique))
  );
}

/**
 * Get GPUs within memory range
 */
export function getGPUsByMemoryRange(minMemory: number, maxMemory?: number): GPUSpec[] {
  return GPU_DATABASE.filter(gpu => {
    if (maxMemory) {
      return gpu.memory >= minMemory && gpu.memory <= maxMemory;
    }
    return gpu.memory >= minMemory;
  });
}

/**
 * Get GPUs within cost range (per hour)
 */
export function getGPUsByCostRange(maxCostPerHour: number): GPUSpec[] {
  return GPU_DATABASE.filter(gpu =>
    gpu.costPerHour <= maxCostPerHour && gpu.costPerHour > 0
  );
}

/**
 * Get all available AWS instance types from the database
 */
export function getAllAWSInstanceTypes(): string[] {
  const instanceTypes = new Set<string>();
  GPU_DATABASE.forEach(gpu => {
    gpu.awsInstanceTypes?.forEach(instance => instanceTypes.add(instance));
  });
  return Array.from(instanceTypes).sort();
}

/**
 * Get GPU recommendations based on memory requirements
 */
export function getGPURecommendationsByMemory(requiredMemoryGB: number): GPUSpec[] {
  // Add 20% buffer for safety
  const memoryWithBuffer = requiredMemoryGB * 1.2;

  return GPU_DATABASE
    .filter(gpu => gpu.memory >= memoryWithBuffer)
    .sort((a, b) => {
      // Sort by cost efficiency (performance per dollar)
      const aEfficiency = a.costPerHour > 0 ? a.fp16Tflops / a.costPerHour : Infinity;
      const bEfficiency = b.costPerHour > 0 ? b.fp16Tflops / b.costPerHour : Infinity;
      return bEfficiency - aEfficiency;
    });
}

/**
 * Database statistics
 */
export const GPU_DATABASE_STATS = {
  totalGPUs: GPU_DATABASE.length,
  vendors: [...new Set(GPU_DATABASE.map(gpu => gpu.vendor))],
  availabilityTypes: [...new Set(GPU_DATABASE.map(gpu => gpu.availability))],
  memoryRange: {
    min: Math.min(...GPU_DATABASE.map(gpu => gpu.memory)),
    max: Math.max(...GPU_DATABASE.map(gpu => gpu.memory)),
  },
  costRange: {
    min: Math.min(...GPU_DATABASE.filter(gpu => gpu.costPerHour > 0).map(gpu => gpu.costPerHour)),
    max: Math.max(...GPU_DATABASE.map(gpu => gpu.costPerHour)),
  },
  supportedTechniques: [...new Set(GPU_DATABASE.flatMap(gpu => gpu.optimizationSupport))],
};