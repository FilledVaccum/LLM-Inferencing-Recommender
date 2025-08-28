import { NextRequest, NextResponse } from 'next/server';
import { APIError } from '@/types';

interface HuggingFaceModel {
  id: string;
  name: string;
  downloads: number;
  likes: number;
  tags: string[];
  pipeline_tag?: string;
  library_name?: string;
}

// Simple in-memory cache for search results
const searchCache = new Map<string, { data: HuggingFaceModel[]; timestamp: number }>();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 30;

// Rate limiting storage
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

/**
 * Rate limiting middleware
 */
function checkRateLimit(clientId: string): boolean {
  const now = Date.now();
  const clientData = rateLimitMap.get(clientId);

  if (!clientData || now > clientData.resetTime) {
    // Reset or initialize rate limit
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
 * Get cached search results if available and not expired
 */
function getCachedResult(query: string): HuggingFaceModel[] | null {
  const cached = searchCache.get(query);
  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }
  return null;
}

/**
 * Cache search results
 */
function setCachedResult(query: string, data: HuggingFaceModel[]): void {
  searchCache.set(query, {
    data,
    timestamp: Date.now()
  });

  // Clean up old cache entries (simple cleanup)
  if (searchCache.size > 100) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) {
      searchCache.delete(oldestKey);
    }
  }
}

/**
 * Search Hugging Face models with error handling and fallback
 */
async function searchHuggingFaceModels(query: string): Promise<HuggingFaceModel[]> {
  try {
    const url = `https://huggingface.co/api/models?search=${encodeURIComponent(query)}&limit=10&filter=text-generation`;
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'LLM-GPU-Recommender/1.0',
      },
      // Add timeout
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });

    if (!response.ok) {
      throw new Error(`Hugging Face API returned ${response.status}: ${response.statusText}`);
    }

    const models = await response.json();
    
    // Transform the response to our expected format
    return models.map((model: Record<string, unknown>) => ({
      id: model.id || model.modelId,
      name: model.id || model.modelId,
      downloads: model.downloads || 0,
      likes: model.likes || 0,
      tags: model.tags || [],
      pipeline_tag: model.pipeline_tag,
      library_name: model.library_name,
    }));

  } catch (error) {
    console.error('Hugging Face API error:', error);
    
    // Return fallback popular models if API fails
    return getFallbackModels(query);
  }
}

/**
 * Fallback models when Hugging Face API is unavailable
 */
function getFallbackModels(query: string): HuggingFaceModel[] {
  const popularModels = [
    { id: 'meta-llama/Llama-2-7b-hf', name: 'Llama 2 7B', downloads: 1000000, likes: 5000, tags: ['llama', '7b'] },
    { id: 'meta-llama/Llama-2-13b-hf', name: 'Llama 2 13B', downloads: 800000, likes: 4000, tags: ['llama', '13b'] },
    { id: 'meta-llama/Llama-2-70b-hf', name: 'Llama 2 70B', downloads: 500000, likes: 3000, tags: ['llama', '70b'] },
    { id: 'mistralai/Mistral-7B-v0.1', name: 'Mistral 7B', downloads: 600000, likes: 3500, tags: ['mistral', '7b'] },
    { id: 'microsoft/DialoGPT-medium', name: 'DialoGPT Medium', downloads: 400000, likes: 2000, tags: ['dialog', 'gpt'] },
    { id: 'EleutherAI/gpt-neo-2.7B', name: 'GPT-Neo 2.7B', downloads: 300000, likes: 1500, tags: ['gpt', 'neo'] },
    { id: 'EleutherAI/gpt-j-6b', name: 'GPT-J 6B', downloads: 450000, likes: 2500, tags: ['gpt', 'j'] },
    { id: 'bigscience/bloom-7b1', name: 'BLOOM 7B', downloads: 350000, likes: 2000, tags: ['bloom', '7b'] },
  ];

  // Simple fuzzy matching for fallback
  const lowerQuery = query.toLowerCase();
  return popularModels.filter(model => 
    model.id.toLowerCase().includes(lowerQuery) ||
    model.name.toLowerCase().includes(lowerQuery) ||
    model.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
  );
}

/**
 * GET /api/models/search
 * Search for Hugging Face models with autocomplete (requirement 7.1, 7.3)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    // Validate query parameter
    if (!query || query.trim().length === 0) {
      const errorResponse: APIError = {
        error: 'Bad Request',
        message: 'Query parameter "q" is required',
        code: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (query.length < 2) {
      const errorResponse: APIError = {
        error: 'Bad Request',
        message: 'Query must be at least 2 characters long',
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
    const cachedResult = getCachedResult(query.trim().toLowerCase());
    if (cachedResult) {
      return NextResponse.json({
        models: cachedResult,
        cached: true,
        timestamp: new Date().toISOString(),
      });
    }

    // Search Hugging Face models
    const models = await searchHuggingFaceModels(query.trim());

    // Cache the result
    setCachedResult(query.trim().toLowerCase(), models);

    return NextResponse.json({
      models,
      cached: false,
      timestamp: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Error in models search API:', error);
    
    const errorResponse: APIError = {
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'An unexpected error occurred',
      code: 500,
    };
    
    return NextResponse.json(errorResponse, { status: 500 });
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