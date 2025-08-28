import { NextRequest, NextResponse } from 'next/server';
import { ModelMetadata, APIError } from '@/types';

// Simple in-memory cache for model metadata
const metadataCache = new Map<string, { data: ModelMetadata; timestamp: number }>();
const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 20;

// Rate limiting storage
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

/**
 * Rate limiting middleware
 */
function checkRateLimit(clientId: string): boolean {
  const now = Date.now();
  const clientData = rateLimitMap.get(clientId);

  if (!clientData || now > clientData.resetTime) {
    rateLimitMap.set(clientId, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW
    });
    return true;
  }

  if (clientData.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }

  clientData.count++;
  return true;
}

/**
 * Get cached metadata if available and not expired
 */
function getCachedMetadata(modelId: string): ModelMetadata | null {
  const cached = metadataCache.get(modelId);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  return null;
}

/**
 * Cache model metadata
 */
function setCachedMetadata(modelId: string, data: ModelMetadata): void {
  metadataCache.set(modelId, {
    data,
    timestamp: Date.now()
  });

  // Clean up old cache entries
  if (metadataCache.size > 50) {
    const oldestKey = metadataCache.keys().next().value;
    if (oldestKey) {
      metadataCache.delete(oldestKey);
    }
  }
}

/**
 * Extract parameter count from model name using common patterns
 */
function extractParameterCountFromName(modelId: string): number | null {
  const patterns = [
    /(\d+\.?\d*)b/i,  // 7b, 13b, 70b, 1.3b
    /(\d+\.?\d*)B/,   // 7B, 13B, 70B
    /(\d+)m/i,        // 125m, 350m (millions)
  ];

  for (const pattern of patterns) {
    const match = modelId.match(pattern);
    if (match) {
      const value = parseFloat(match[1]);
      if (pattern.source.includes('m')) {
        return value * 1e6; // Convert millions to actual count
      } else {
        return value * 1e9; // Convert billions to actual count
      }
    }
  }

  return null;
}

/**
 * Estimate hidden size from parameter count using common model architectures
 */
function estimateHiddenSizeFromParams(paramCount: number): number {
  // Common parameter count to hidden size mappings
  const mappings = [
    { params: 125e6, hiddenSize: 768 },    // GPT-2 small
    { params: 350e6, hiddenSize: 1024 },   // GPT-2 medium
    { params: 774e6, hiddenSize: 1280 },   // GPT-2 large
    { params: 1.5e9, hiddenSize: 1600 },   // GPT-2 XL
    { params: 6e9, hiddenSize: 4096 },     // GPT-J 6B
    { params: 7e9, hiddenSize: 4096 },     // Llama 7B
    { params: 13e9, hiddenSize: 5120 },    // Llama 13B
    { params: 30e9, hiddenSize: 6656 },    // Llama 30B
    { params: 70e9, hiddenSize: 8192 },    // Llama 70B
  ];

  // Find closest match
  let closest = mappings[0];
  let minDiff = Math.abs(paramCount - closest.params);

  for (const mapping of mappings) {
    const diff = Math.abs(paramCount - mapping.params);
    if (diff < minDiff) {
      minDiff = diff;
      closest = mapping;
    }
  }

  return closest.hiddenSize;
}

/**
 * Get fallback metadata when Hugging Face API is unavailable
 */
function getFallbackMetadata(modelId: string): ModelMetadata {
  const paramCount = extractParameterCountFromName(modelId);
  const estimatedParams = paramCount || 7e9; // Default to 7B if can't extract
  const hiddenSize = estimateHiddenSizeFromParams(estimatedParams);

  return {
    id: modelId,
    parameterCount: estimatedParams,
    hiddenSize: hiddenSize,
    vocabularySize: 32000, // Common default
    maxSequenceLength: 2048, // Common default
    architecture: 'transformer',
    quantizationSupport: true, // Assume most models support quantization
  };
}

/**
 * Fetch model metadata from Hugging Face API
 */
async function fetchHuggingFaceMetadata(modelId: string): Promise<ModelMetadata> {
  try {
    // First try to get model info
    const modelUrl = `https://huggingface.co/api/models/${encodeURIComponent(modelId)}`;
    const modelResponse = await fetch(modelUrl, {
      headers: {
        'User-Agent': 'LLM-GPU-Recommender/1.0',
      },
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });

    if (!modelResponse.ok) {
      throw new Error(`Model API returned ${modelResponse.status}`);
    }

    const modelData = await modelResponse.json();

    // Try to get config.json for detailed parameters
    let configData: Record<string, unknown> = {};
    try {
      const configUrl = `https://huggingface.co/${encodeURIComponent(modelId)}/resolve/main/config.json`;
      const configResponse = await fetch(configUrl, {
        headers: {
          'User-Agent': 'LLM-GPU-Recommender/1.0',
        },
        signal: AbortSignal.timeout(5000), // 5 second timeout for config
      });

      if (configResponse.ok) {
        configData = await configResponse.json();
      }
    } catch (configError) {
      console.warn('Could not fetch config.json for', modelId, configError);
    }

    // Extract parameter count from various sources
    let parameterCount = 0;
    
    // Try to get from model data
    if (modelData.safetensors && typeof modelData.safetensors.parameters === 'number') {
      parameterCount = modelData.safetensors.parameters;
    } else if (typeof configData.n_parameters === 'number') {
      parameterCount = configData.n_parameters;
    } else {
      // Fall back to name extraction
      const extractedParams = extractParameterCountFromName(modelId);
      parameterCount = extractedParams || 7e9; // Default to 7B
    }

    // Extract other parameters from config
    const hiddenSize = (typeof configData.hidden_size === 'number' ? configData.hidden_size : null) || 
                      (typeof configData.d_model === 'number' ? configData.d_model : null) || 
                      (typeof configData.n_embd === 'number' ? configData.n_embd : null) || 
                      estimateHiddenSizeFromParams(parameterCount);

    const vocabularySize = (typeof configData.vocab_size === 'number' ? configData.vocab_size : null) || 
                          (typeof configData.vocabulary_size === 'number' ? configData.vocabulary_size : null) || 
                          32000;

    const maxSequenceLength = (typeof configData.max_position_embeddings === 'number' ? configData.max_position_embeddings : null) || 
                             (typeof configData.n_positions === 'number' ? configData.n_positions : null) || 
                             (typeof configData.max_sequence_length === 'number' ? configData.max_sequence_length : null) || 
                             2048;

    const architecture = (typeof configData.model_type === 'string' ? configData.model_type : null) || 
                        (Array.isArray(configData.architectures) && typeof configData.architectures[0] === 'string' ? configData.architectures[0] : null) || 
                        'transformer';

    return {
      id: modelId,
      parameterCount,
      hiddenSize,
      vocabularySize,
      maxSequenceLength,
      architecture,
      quantizationSupport: true, // Most modern models support quantization
    };

  } catch (error) {
    console.error('Hugging Face metadata fetch error:', error);
    // Return fallback metadata
    return getFallbackMetadata(modelId);
  }
}

/**
 * GET /api/models/[modelId]
 * Get model metadata with fallback handling (requirement 7.2, 7.3)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ modelId: string }> }
) {
  try {
    const resolvedParams = await params;
    const modelId = decodeURIComponent(resolvedParams.modelId);

    // Validate model ID
    if (!modelId || modelId.trim().length === 0) {
      const errorResponse: APIError = {
        error: 'Bad Request',
        message: 'Model ID is required',
        code: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Basic validation for model ID format
    if (modelId.length > 200 || !/^[a-zA-Z0-9._/-]+$/.test(modelId)) {
      const errorResponse: APIError = {
        error: 'Bad Request',
        message: 'Invalid model ID format',
        code: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Get client identifier for rate limiting
    const clientId = request.headers.get('x-forwarded-for') || 
                    request.headers.get('x-real-ip') || 
                    'unknown';

    // Check rate limit
    if (!checkRateLimit(clientId)) {
      const errorResponse: APIError = {
        error: 'Rate Limit Exceeded',
        message: 'Too many requests. Please try again later.',
        code: 429,
      };
      return NextResponse.json(errorResponse, { status: 429 });
    }

    // Check cache first
    const cachedMetadata = getCachedMetadata(modelId);
    if (cachedMetadata) {
      return NextResponse.json({
        metadata: cachedMetadata,
        cached: true,
        timestamp: new Date().toISOString(),
      });
    }

    // Fetch metadata from Hugging Face
    const metadata = await fetchHuggingFaceMetadata(modelId);

    // Cache the result
    setCachedMetadata(modelId, metadata);

    return NextResponse.json({
      metadata,
      cached: false,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error in model metadata API:', error);
    
    // Try to provide fallback metadata even on error
    try {
      const resolvedParams = await params;
      const fallbackMetadata = getFallbackMetadata(resolvedParams.modelId);
      return NextResponse.json({
        metadata: fallbackMetadata,
        cached: false,
        fallback: true,
        timestamp: new Date().toISOString(),
      });
    } catch {
      const errorResponse: APIError = {
        error: 'Internal Server Error',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
        code: 500,
      };
      
      return NextResponse.json(errorResponse, { status: 500 });
    }
  }
}

/**
 * POST method not allowed
 */
export async function POST() {
  const errorResponse: APIError = {
    error: 'Method Not Allowed',
    message: 'This endpoint only accepts GET requests',
    code: 405,
  };
  
  return NextResponse.json(errorResponse, { status: 405 });
}