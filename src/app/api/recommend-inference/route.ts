import { NextRequest, NextResponse } from 'next/server';
import { InferenceRequest, GPURecommendation, APIError, MemoryCalculation, GPUSpec, OptimizationTechnique, AWSServiceRecommendation } from '@/types';
import { calculateInferenceMemoryAndMethod, estimateHiddenSizeFromParams } from '@/utils/memoryCalculator';
import { scoreAndRankGPUs } from '@/utils/gpuScoring';
import { GPU_DATABASE } from '@/data/gpuDatabase';

/**
 * Validate inference request data
 */
function validateInferenceRequest(data: unknown): { isValid: boolean; errors: string[]; request?: InferenceRequest } {
  const errors: string[] = [];

  // Type guard to ensure data is an object
  if (!data || typeof data !== 'object') {
    errors.push('Request body must be a valid object');
    return { isValid: false, errors };
  }

  const requestData = data as Record<string, unknown>;

  // Check required fields
  if (!requestData.modelId || typeof requestData.modelId !== 'string') {
    errors.push('modelId is required and must be a string');
  }

  if (!requestData.paramCount || typeof requestData.paramCount !== 'number' || requestData.paramCount <= 0) {
    errors.push('paramCount is required and must be a positive number');
  }

  if (!requestData.seqLen || typeof requestData.seqLen !== 'number' || requestData.seqLen <= 0) {
    errors.push('seqLen is required and must be a positive number');
  }

  if (!requestData.batchSize || typeof requestData.batchSize !== 'number' || requestData.batchSize <= 0) {
    errors.push('batchSize is required and must be a positive number');
  }

  if (typeof requestData.latencyMs !== 'number' || requestData.latencyMs < 0) {
    errors.push('latencyMs is required and must be a non-negative number');
  }

  if (typeof requestData.throughputTps !== 'number' || requestData.throughputTps < 0) {
    errors.push('throughputTps is required and must be a non-negative number');
  }

  if (!Array.isArray(requestData.techniques)) {
    errors.push('techniques is required and must be an array');
  }

  // Validate ranges
  if (requestData.paramCount && typeof requestData.paramCount === 'number' && requestData.paramCount > 1e12) {
    errors.push('paramCount seems unreasonably large (> 1T parameters)');
  }

  if (requestData.seqLen && typeof requestData.seqLen === 'number' && requestData.seqLen > 1e6) {
    errors.push('seqLen seems unreasonably large (> 1M tokens)');
  }

  if (requestData.batchSize && typeof requestData.batchSize === 'number' && requestData.batchSize > 10000) {
    errors.push('batchSize seems unreasonably large (> 10,000)');
  }

  if (errors.length === 0) {
    return {
      isValid: true,
      errors: [],
      request: {
        modelId: requestData.modelId as string,
        paramCount: requestData.paramCount as number,
        seqLen: requestData.seqLen as number,
        batchSize: requestData.batchSize as number,
        latencyMs: requestData.latencyMs as number,
        throughputTps: requestData.throughputTps as number,
        techniques: requestData.techniques as OptimizationTechnique[],
      }
    };
  }

  return { isValid: false, errors };
}

/**
 * Generate AWS service recommendations based on GPU requirements (requirements 8.1, 8.2, 8.3, 8.4)
 */
function generateAWSServiceRecommendations(
  gpu: GPUSpec & { compositeScore: number },
  requirements: InferenceRequest,
  memoryCalculation: MemoryCalculation
): AWSServiceRecommendation[] {
  const recommendations: AWSServiceRecommendation[] = [];

  // EC2 recommendations for direct GPU access
  if (gpu.awsInstanceTypes && gpu.awsInstanceTypes.length > 0) {
    let reasoning = `Direct GPU access with ${gpu.name}`;
    let costEffectiveness = 0.7;

    if (requirements.techniques.includes('tensor-parallel') || memoryCalculation.recommendedMethod === 'sharded-model-parallelism') {
      reasoning += ', ideal for multi-GPU setups';
      costEffectiveness += 0.1;
    }

    if (gpu.costPerHour < 5) {
      reasoning += ', cost-effective for continuous workloads';
      costEffectiveness += 0.1;
    }

    recommendations.push({
      service: `EC2 (${gpu.awsInstanceTypes[0]})`,
      reasoning,
      costEffectiveness
    });
  }

  // SageMaker recommendations for managed ML
  if (requirements.paramCount <= 70e9) { // Up to 70B parameters
    let reasoning = 'Managed ML platform with built-in optimization';
    let costEffectiveness = 0.6;

    if (requirements.techniques.includes('quantization')) {
      reasoning += ', supports automatic model optimization';
      costEffectiveness += 0.1;
    }

    if (requirements.latencyMs > 100) {
      reasoning += ', good for batch inference workloads';
      costEffectiveness += 0.1;
    } else {
      reasoning += ', real-time inference endpoints available';
    }

    recommendations.push({
      service: 'SageMaker Inference',
      reasoning,
      costEffectiveness
    });
  }

  // Bedrock recommendations for foundation models
  if (requirements.modelId.includes('llama') || requirements.modelId.includes('claude') || requirements.modelId.includes('titan')) {
    let reasoning = 'Serverless foundation model access';
    let costEffectiveness = 0.8;

    if (requirements.throughputTps < 100) {
      reasoning += ', pay-per-token pricing ideal for low-volume usage';
      costEffectiveness += 0.1;
    }

    if (requirements.techniques.length === 0) {
      reasoning += ', no infrastructure management required';
      costEffectiveness += 0.1;
    }

    recommendations.push({
      service: 'Amazon Bedrock',
      reasoning,
      costEffectiveness
    });
  }

  // Inferentia/Trainium recommendations for AWS silicon
  if (gpu.vendor === 'AWS') {
    let reasoning = 'AWS-optimized silicon for cost-effective inference';
    let costEffectiveness = 0.9;

    if (requirements.techniques.includes('quantization')) {
      reasoning += ', excellent INT8 performance';
      costEffectiveness += 0.1;
    }

    if (memoryCalculation.totalMemory > 32) {
      reasoning += ', high-memory configurations available';
    }

    const serviceName = gpu.id.includes('inf2') ? 'EC2 Inf2 (Inferentia2)' : 'EC2 Trn1 (Trainium)';
    recommendations.push({
      service: serviceName,
      reasoning,
      costEffectiveness
    });
  }

  // EKS recommendations for containerized deployments
  if (requirements.techniques.includes('vllm') || requirements.batchSize > 1) {
    let reasoning = 'Containerized deployment with auto-scaling';
    let costEffectiveness = 0.5;

    if (requirements.throughputTps > 100) {
      reasoning += ', excellent for high-throughput workloads';
      costEffectiveness += 0.2;
    }

    if (requirements.techniques.includes('tensor-parallel')) {
      reasoning += ', supports distributed inference';
      costEffectiveness += 0.1;
    }

    recommendations.push({
      service: 'EKS with GPU nodes',
      reasoning,
      costEffectiveness
    });
  }

  // Lambda recommendations for lightweight models
  if (requirements.paramCount <= 1e9 && requirements.latencyMs < 15000) { // Up to 1B params, under 15s timeout
    recommendations.push({
      service: 'Lambda with Container Images',
      reasoning: 'Serverless deployment for small models, automatic scaling',
      costEffectiveness: 0.7
    });
  }

  // Sort by cost effectiveness and return top recommendations
  return recommendations
    .sort((a, b) => b.costEffectiveness - a.costEffectiveness)
    .slice(0, 3); // Return top 3 AWS service recommendations
}

/**
 * Generate rationale text for GPU recommendation
 */
function generateRationale(
  gpu: GPUSpec & { compositeScore: number },
  requirements: InferenceRequest,
  memoryCalculation: MemoryCalculation,
  rank: number
): string {
  const reasons: string[] = [];

  // Cost-based rationale
  if (rank === 0 && gpu.costPerHour < 2) {
    reasons.push('Most cost-effective option');
  } else if (gpu.costPerHour < 1) {
    reasons.push('Budget-friendly choice');
  } else if (gpu.costPerHour > 20) {
    reasons.push('Premium performance option');
  }

  // Memory fit rationale
  const memoryRatio = memoryCalculation.totalMemory / gpu.memory;
  if (memoryRatio <= 0.7) {
    reasons.push('Excellent memory headroom');
  } else if (memoryRatio <= 0.9) {
    reasons.push('Good memory fit');
  } else if (memoryRatio > 1) {
    reasons.push('Requires memory optimization');
  }

  // Performance rationale
  if (gpu.fp16Tflops > 500) {
    reasons.push('High-performance compute');
  } else if (gpu.fp16Tflops < 100) {
    reasons.push('Efficient for smaller models');
  }

  // Technique support rationale
  const supportedTechniques = requirements.techniques.filter(tech => 
    gpu.optimizationSupport.includes(tech)
  );
  if (supportedTechniques.length === requirements.techniques.length) {
    reasons.push('Full optimization support');
  } else if (supportedTechniques.length > 0) {
    reasons.push(`Supports ${supportedTechniques.length}/${requirements.techniques.length} optimizations`);
  }

  // Vendor-specific rationale
  if (gpu.vendor === 'AWS') {
    reasons.push('AWS-native acceleration');
  } else if (gpu.vendor === 'NVIDIA') {
    reasons.push('CUDA ecosystem support');
  }

  return reasons.length > 0 ? reasons.join(', ') : 'Balanced performance and cost';
}

/**
 * Estimate latency for a GPU based on requirements
 */
function estimateLatency(gpu: GPUSpec, requirements: InferenceRequest): number {
  // Simplified latency estimation
  const baseLatency = (requirements.paramCount * requirements.seqLen) / (gpu.fp16Tflops * 1e12) * 1000;
  const batchAdjustment = Math.max(0.5, 1 / Math.sqrt(requirements.batchSize));
  const memoryLatency = (requirements.paramCount * 2) / (gpu.memoryBandwidth * 1e9) * 1000;
  
  return Math.max(baseLatency * batchAdjustment, memoryLatency);
}

/**
 * Estimate throughput for a GPU based on requirements
 */
function estimateThroughput(gpu: GPUSpec, requirements: InferenceRequest): number {
  // Simplified throughput estimation
  const computeThroughput = (gpu.fp16Tflops * 1e12) / (requirements.paramCount * requirements.seqLen);
  const memoryThroughput = (gpu.memoryBandwidth * 1e9) / (requirements.paramCount * 2);
  const baseThroughput = Math.min(computeThroughput, memoryThroughput);
  
  return baseThroughput * requirements.batchSize;
}

/**
 * POST /api/recommend-inference
 * Main recommendation endpoint (requirement 2.2, 2.3, 5.6)
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();
    
    // Validate request (requirement 2.2)
    const validation = validateInferenceRequest(body);
    if (!validation.isValid) {
      const errorResponse: APIError = {
        error: 'Validation Error',
        message: 'Invalid request parameters',
        code: 400,
        details: validation.errors
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const inferenceRequest = validation.request!;

    // Calculate memory requirements using the utility
    const hiddenSize = estimateHiddenSizeFromParams(inferenceRequest.paramCount);
    const memoryCalculation = calculateInferenceMemoryAndMethod(
      {
        parameterCount: inferenceRequest.paramCount,
        sequenceLength: inferenceRequest.seqLen,
        batchSize: inferenceRequest.batchSize,
        hiddenSize: hiddenSize,
      },
      80 // Use 80GB as reference for method determination
    );

    // Score and rank GPUs (requirement 5.6)
    const scoredGPUs = scoreAndRankGPUs(GPU_DATABASE, inferenceRequest, memoryCalculation, 3);

    // Convert to GPURecommendation format with AWS service recommendations (requirement 2.3, 8.1-8.4)
    const recommendations: GPURecommendation[] = scoredGPUs.map((gpu, index) => ({
      id: gpu.id,
      name: gpu.name,
      vendor: gpu.vendor,
      estimatedCost: gpu.costPerHour,
      latency: estimateLatency(gpu, inferenceRequest),
      throughput: estimateThroughput(gpu, inferenceRequest),
      memory: gpu.memory,
      memoryBandwidth: gpu.memoryBandwidth,
      fp16Tflops: gpu.fp16Tflops,
      int8Tflops: gpu.int8Tflops,
      rationale: generateRationale(gpu, inferenceRequest, memoryCalculation, index),
      compositeScore: gpu.compositeScore,
      awsServices: generateAWSServiceRecommendations(gpu, inferenceRequest, memoryCalculation),
    }));

    return NextResponse.json({
      recommendations,
      memoryCalculation,
      metadata: {
        totalGPUsEvaluated: GPU_DATABASE.length,
        inferenceMethod: memoryCalculation.recommendedMethod,
        timestamp: new Date().toISOString(),
      }
    });

  } catch (error) {
    console.error('Error in recommend-inference API:', error);
    
    const errorResponse: APIError = {
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'An unexpected error occurred',
      code: 500,
    };
    
    return NextResponse.json(errorResponse, { status: 500 });
  }
}

/**
 * GET method not allowed
 */
export async function GET() {
  const errorResponse: APIError = {
    error: 'Method Not Allowed',
    message: 'This endpoint only accepts POST requests',
    code: 405,
  };
  
  return NextResponse.json(errorResponse, { status: 405 });
}