// Core interfaces for the LLM GPU Recommender

export interface InferenceRequest {
  modelId: string;
  paramCount: number;
  seqLen: number;
  batchSize: number;
  latencyMs: number;
  throughputTps: number;
  techniques: OptimizationTechnique[];
}

export interface GPURecommendation {
  id: string;
  name: string;
  vendor: string;
  estimatedCost: number;
  latency: number;
  throughput: number;
  memory: number;
  memoryBandwidth: number;
  fp16Tflops: number;
  int8Tflops: number;
  rationale: string;
  compositeScore: number;
  awsServices?: AWSServiceRecommendation[];
}

export interface MemoryCalculation {
  modelMemory: number;
  activationMemory: number;
  totalMemory: number;
  recommendedMethod: InferenceMethod;
  bufferMemory: number;
}

export interface GPUSpec {
  id: string;
  name: string;
  vendor: 'NVIDIA' | 'AMD' | 'AWS' | 'Google';
  memory: number; // GB
  memoryBandwidth: number; // GB/s
  fp16Tflops: number;
  int8Tflops: number;
  costPerHour: number; // USD
  availability: 'cloud' | 'on-premise' | 'both';
  awsInstanceTypes?: string[];
  optimizationSupport: OptimizationTechnique[];
}

export interface ModelMetadata {
  id: string;
  parameterCount: number;
  hiddenSize: number;
  vocabularySize: number;
  maxSequenceLength: number;
  architecture: string;
  quantizationSupport: boolean;
}

export interface AWSServiceRecommendation {
  service: string;
  reasoning: string;
  costEffectiveness: number;
}

export interface ScoringWeights {
  cost: 0.4;
  latency: 0.3;
  throughput: 0.2;
  memoryFit: 0.05;
  techniqueBoost: 0.05;
}

export interface APIError {
  error: string;
  message: string;
  code: number;
  details?: unknown;
}

export type OptimizationTechnique = 
  | 'vllm'
  | 'quantization'
  | 'onnx-runtime'
  | 'tensor-parallel'
  | 'flash-attention'
  | 'deepspeed';

export type InferenceMethod = 
  | 'standard-single-gpu'
  | 'sharded-model-parallelism'
  | 'quantization-offloading';