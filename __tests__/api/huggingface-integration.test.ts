/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { GET as searchGET } from '@/app/api/models/search/route';
import { GET as metadataGET } from '@/app/api/models/[modelId]/route';

// Mock fetch globally
global.fetch = jest.fn();

describe('Hugging Face API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  describe('Model Search Integration', () => {
    it('should handle successful Hugging Face API response', async () => {
      const mockHuggingFaceResponse = [
        {
          id: 'microsoft/DialoGPT-medium',
          downloads: 1500000,
          likes: 750,
          tags: ['conversational', 'pytorch', 'gpt2'],
          pipeline_tag: 'text-generation',
          library_name: 'transformers'
        },
        {
          id: 'gpt2',
          downloads: 5000000,
          likes: 2500,
          tags: ['text-generation', 'pytorch'],
          pipeline_tag: 'text-generation',
          library_name: 'transformers'
        }
      ];

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockHuggingFaceResponse,
      });

      const request = new NextRequest('http://localhost:3000/api/models/search?q=gpt');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.models).toBeDefined();
      expect(Array.isArray(data.models)).toBe(true);
      expect(data.models.length).toBeGreaterThan(0);
      expect(data.cached).toBe(false);
      expect(data.timestamp).toBeDefined();

      // Verify API was called with correct parameters
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('huggingface.co/api/models'),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'User-Agent': expect.any(String)
          })
        })
      );

      // Check that models have expected structure
      data.models.forEach((model: any) => {
        expect(model.id).toBeDefined();
        expect(typeof model.id).toBe('string');
        if (model.downloads !== undefined) {
          expect(typeof model.downloads).toBe('number');
        }
        if (model.likes !== undefined) {
          expect(typeof model.likes).toBe('number');
        }
      });
    });

    it('should handle Hugging Face API rate limiting', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        json: async () => ({ error: 'Rate limit exceeded' }),
      });

      const request = new NextRequest('http://localhost:3000/api/models/search?q=llama');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200); // Should fallback gracefully
      expect(data.models).toBeDefined();
      expect(Array.isArray(data.models)).toBe(true);
      expect(data.cached).toBe(false);
    });

    it('should handle Hugging Face API timeout', async () => {
      (global.fetch as jest.Mock).mockImplementationOnce(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), 100)
        )
      );

      const request = new NextRequest('http://localhost:3000/api/models/search?q=timeout-test');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200); // Should fallback gracefully
      expect(data.models).toBeDefined();
      expect(Array.isArray(data.models)).toBe(true);
    });

    it('should handle malformed Hugging Face API response', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => { throw new Error('Invalid JSON'); },
      });

      const request = new NextRequest('http://localhost:3000/api/models/search?q=malformed');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200); // Should fallback gracefully
      expect(data.models).toBeDefined();
      expect(Array.isArray(data.models)).toBe(true);
    });

    it('should filter and sort results appropriately', async () => {
      const mockHuggingFaceResponse = [
        {
          id: 'low-quality-model',
          downloads: 10,
          likes: 1,
          tags: ['text-generation'],
          pipeline_tag: 'text-generation'
        },
        {
          id: 'high-quality-model',
          downloads: 1000000,
          likes: 5000,
          tags: ['text-generation', 'pytorch'],
          pipeline_tag: 'text-generation'
        },
        {
          id: 'medium-quality-model',
          downloads: 50000,
          likes: 250,
          tags: ['text-generation'],
          pipeline_tag: 'text-generation'
        }
      ];

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockHuggingFaceResponse,
      });

      const request = new NextRequest('http://localhost:3000/api/models/search?q=quality-test');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.models.length).toBeGreaterThan(0);

      // Should be sorted by popularity (downloads + likes)
      for (let i = 1; i < data.models.length; i++) {
        const prevPopularity = (data.models[i-1].downloads || 0) + (data.models[i-1].likes || 0);
        const currPopularity = (data.models[i].downloads || 0) + (data.models[i].likes || 0);
        expect(prevPopularity).toBeGreaterThanOrEqual(currPopularity);
      }
    });

    it('should respect search result limits', async () => {
      const mockLargeResponse = Array.from({ length: 100 }, (_, i) => ({
        id: `model-${i}`,
        downloads: 1000 - i,
        likes: 100 - i,
        tags: ['text-generation'],
        pipeline_tag: 'text-generation'
      }));

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockLargeResponse,
      });

      const request = new NextRequest('http://localhost:3000/api/models/search?q=large-result-set');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.models.length).toBeLessThanOrEqual(20); // Should be limited
    });
  });

  describe('Model Metadata Integration', () => {
    it('should handle successful metadata retrieval', async () => {
      const mockModelResponse = {
        id: 'microsoft/DialoGPT-medium',
        safetensors: {
          parameters: 117000000,
          total: 117000000
        },
        tags: ['pytorch', 'gpt2'],
        pipeline_tag: 'text-generation'
      };

      const mockConfigResponse = {
        hidden_size: 1024,
        vocab_size: 50257,
        max_position_embeddings: 1024,
        model_type: 'gpt2',
        n_layer: 24,
        n_head: 16
      };

      (global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockModelResponse,
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockConfigResponse,
        });

      const request = new NextRequest('http://localhost:3000/api/models/microsoft/DialoGPT-medium');
      const params = Promise.resolve({ modelId: 'microsoft/DialoGPT-medium' });
      const response = await metadataGET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.metadata).toBeDefined();
      expect(data.metadata.id).toBe('microsoft/DialoGPT-medium');
      expect(data.cached).toBe(false);

      // Verify both API calls were made
      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('huggingface.co/api/models/microsoft/DialoGPT-medium'),
        expect.any(Object)
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('huggingface.co/microsoft/DialoGPT-medium/raw/main/config.json'),
        expect.any(Object)
      );
    });

    it('should handle partial metadata availability', async () => {
      const mockModelResponse = {
        id: 'test-model',
        safetensors: {
          parameters: 7000000000
        }
      };

      (global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockModelResponse,
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          statusText: 'Not Found'
        });

      const request = new NextRequest('http://localhost:3000/api/models/test-model');
      const params = Promise.resolve({ modelId: 'test-model' });
      const response = await metadataGET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.metadata).toBeDefined();
      expect(data.metadata.id).toBe('test-model');
      // Should use fallback values when config is not available
      expect(data.metadata.hiddenSize).toBeDefined();
      expect(data.metadata.vocabularySize).toBeDefined();
    });

    it('should handle model not found', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found'
      });

      const request = new NextRequest('http://localhost:3000/api/models/nonexistent-model');
      const params = Promise.resolve({ modelId: 'nonexistent-model' });
      const response = await metadataGET(request, { params });
      const data = await response.json();

      expect(response.status).toBe(200); // Should fallback gracefully
      expect(data.metadata).toBeDefined();
      expect(data.metadata.id).toBe('nonexistent-model');
      // Should use fallback values
      expect(data.metadata.parameterCount).toBeDefined();
      expect(data.metadata.hiddenSize).toBeDefined();
    });

    it('should extract parameter count from model name when API fails', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      const testCases = [
        { modelId: 'llama-7b-chat', expectedParams: 7e9 },
        { modelId: 'model-13B-instruct', expectedParams: 13e9 },
        { modelId: 'gpt-70b-base', expectedParams: 70e9 },
        { modelId: 'unknown-model', expectedParams: 7e9 } // Default fallback
      ];

      for (const { modelId, expectedParams } of testCases) {
        const request = new NextRequest(`http://localhost:3000/api/models/${modelId}`);
        const params = Promise.resolve({ modelId });
        const response = await metadataGET(request, { params });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.metadata.parameterCount).toBe(expectedParams);
      }
    });

    it('should handle concurrent metadata requests', async () => {
      const mockResponse = {
        id: 'concurrent-test',
        safetensors: { parameters: 1000000000 }
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      // Make multiple concurrent requests
      const requests = Array.from({ length: 5 }, (_, i) => {
        const request = new NextRequest(`http://localhost:3000/api/models/concurrent-test-${i}`);
        const params = Promise.resolve({ modelId: `concurrent-test-${i}` });
        return metadataGET(request, { params });
      });

      const responses = await Promise.all(requests);

      // All should succeed
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      // Should have made appropriate number of API calls
      expect(global.fetch).toHaveBeenCalled();
    });
  });

  describe('Caching Behavior', () => {
    it('should cache search results appropriately', async () => {
      const mockResponse = [
        { id: 'cache-test-model', downloads: 1000, likes: 100, tags: [] }
      ];

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      // First request
      const request1 = new NextRequest('http://localhost:3000/api/models/search?q=cache-test');
      const response1 = await searchGET(request1);
      const data1 = await response1.json();

      expect(response1.status).toBe(200);
      expect(data1.cached).toBe(false);

      // Second request should be cached
      const request2 = new NextRequest('http://localhost:3000/api/models/search?q=cache-test');
      const response2 = await searchGET(request2);
      const data2 = await response2.json();

      expect(response2.status).toBe(200);
      expect(data2.cached).toBe(true);
      expect(data2.models).toEqual(data1.models);
    });

    it('should cache metadata results appropriately', async () => {
      const mockResponse = {
        id: 'metadata-cache-test',
        safetensors: { parameters: 1000000000 }
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      // First request
      const request1 = new NextRequest('http://localhost:3000/api/models/metadata-cache-test');
      const params1 = Promise.resolve({ modelId: 'metadata-cache-test' });
      const response1 = await metadataGET(request1, { params: params1 });
      const data1 = await response1.json();

      expect(response1.status).toBe(200);
      expect(data1.cached).toBe(false);

      // Second request should be cached
      const request2 = new NextRequest('http://localhost:3000/api/models/metadata-cache-test');
      const params2 = Promise.resolve({ modelId: 'metadata-cache-test' });
      const response2 = await metadataGET(request2, { params: params2 });
      const data2 = await response2.json();

      expect(response2.status).toBe(200);
      expect(data2.cached).toBe(true);
      expect(data2.metadata).toEqual(data1.metadata);
    });
  });

  describe('Error Recovery and Resilience', () => {
    it('should recover from temporary network failures', async () => {
      // First call fails
      (global.fetch as jest.Mock)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => [{ id: 'recovery-test', downloads: 1000, likes: 100 }],
        });

      // First request should fallback
      const request1 = new NextRequest('http://localhost:3000/api/models/search?q=recovery-test');
      const response1 = await searchGET(request1);
      const data1 = await response1.json();

      expect(response1.status).toBe(200);
      expect(data1.models).toBeDefined();

      // Second request should succeed with actual API
      const request2 = new NextRequest('http://localhost:3000/api/models/search?q=recovery-test-2');
      const response2 = await searchGET(request2);
      const data2 = await response2.json();

      expect(response2.status).toBe(200);
      expect(data2.models).toBeDefined();
    });

    it('should handle API response format changes gracefully', async () => {
      // Mock unexpected response format
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          // Unexpected format - object instead of array
          results: [{ id: 'format-test' }],
          total: 1
        }),
      });

      const request = new NextRequest('http://localhost:3000/api/models/search?q=format-test');
      const response = await searchGET(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.models).toBeDefined();
      expect(Array.isArray(data.models)).toBe(true);
    });
  });
});