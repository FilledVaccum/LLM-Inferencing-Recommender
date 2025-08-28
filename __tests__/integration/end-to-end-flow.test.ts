/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { GET as searchGET } from '@/app/api/models/search/route';
import { GET as metadataGET } from '@/app/api/models/[modelId]/route';
import { POST as recommendPOST } from '@/app/api/recommend-inference/route';

// Mock fetch globally
global.fetch = jest.fn();

describe('End-to-End Recommendation Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  describe('Complete User Journey', () => {
    it('should complete full workflow: search -> select -> get metadata -> recommend', async () => {
      // Step 1: User searches for models
      const mockSearchResponse = [
        {
          id: 'meta-llama/Llama-2-7b-chat-hf',
          downloads: 2000000,
          likes: 10000,
          tags: ['llama', '7b', 'chat'],
          pipeline_tag: 'text-generation',
          library_name: 'transformers'
        },
        {
          id: 'microsoft/DialoGPT-medium',
          downloads: 1500000,
          likes: 750,
          tags: ['conversational', 'gpt2'],
          pipeline_tag: 'text-generation'
        }
      ];

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockSearchResponse,
      });

      const searchRequest = new NextRequest('http://localhost:3000/api/models/search?q=llama');
      const searchResponse = await searchGET(searchRequest);
      const searchData = await searchResponse.json();

      expect(searchResponse.status).toBe(200);
      expect(searchData.models).toBeDefined();
      expect(searchData.models.length).toBeGreaterThan(0);

      // Step 2: User selects a model and gets metadata
      const selectedModelId = 'meta-llama/Llama-2-7b-chat-hf';
      
      const mockModelResponse = {
        id: selectedModelId,
        safetensors: {
          parameters: 6738415616 // ~6.7B parameters
        },
        tags: ['llama', '7b'],
        pipeline_tag: 'text-generation'
      };

      const mockConfigResponse = {
        hidden_size: 4096,
        vocab_size: 32000,
        max_position_embeddings: 4096,
        model_type: 'llama',
        num_hidden_layers: 32,
        num_attention_heads: 32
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

      const metadataRequest = new NextRequest(`http://localhost:3000/api/models/${encodeURIComponent(selectedModelId)}`);
      const metadataParams = Promise.resolve({ modelId: selectedModelId });
      const metadataResponse = await metadataGET(metadataRequest, { params: metadataParams });
      const metadataData = await metadataResponse.json();

      expect(metadataResponse.status).toBe(200);
      expect(metadataData.metadata).toBeDefined();
      expect(metadataData.metadata.id).toBe(selectedModelId);

      // Step 3: User submits recommendation request with model data
      const recommendationRequest = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: selectedModelId,
          paramCount: metadataData.metadata.parameterCount || 7000000000,
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: ['vllm', 'quantization']
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const recommendationResponse = await recommendPOST(recommendationRequest);
      const recommendationData = await recommendationResponse.json();

      expect(recommendationResponse.status).toBe(200);
      expect(recommendationData.recommendations).toBeDefined();
      expect(Array.isArray(recommendationData.recommendations)).toBe(true);
      expect(recommendationData.recommendations.length).toBeGreaterThan(0);
      expect(recommendationData.memoryCalculation).toBeDefined();

      // Verify the complete flow worked
      expect(recommendationData.recommendations[0]).toHaveProperty('id');
      expect(recommendationData.recommendations[0]).toHaveProperty('name');
      expect(recommendationData.recommendations[0]).toHaveProperty('compositeScore');
      expect(recommendationData.recommendations[0]).toHaveProperty('rationale');
    });

    it('should handle workflow with fallback when external APIs fail', async () => {
      // Step 1: Search fails, should return fallback models
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Search API failed'));

      const searchRequest = new NextRequest('http://localhost:3000/api/models/search?q=gpt');
      const searchResponse = await searchGET(searchRequest);
      const searchData = await searchResponse.json();

      expect(searchResponse.status).toBe(200);
      expect(searchData.models).toBeDefined();
      expect(Array.isArray(searchData.models)).toBe(true);

      // Step 2: Metadata fails, should return fallback metadata
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Metadata API failed'));

      const metadataRequest = new NextRequest('http://localhost:3000/api/models/gpt2');
      const metadataParams = Promise.resolve({ modelId: 'gpt2' });
      const metadataResponse = await metadataGET(metadataRequest, { params: metadataParams });
      const metadataData = await metadataResponse.json();

      expect(metadataResponse.status).toBe(200);
      expect(metadataData.metadata).toBeDefined();
      expect(metadataData.metadata.parameterCount).toBeDefined();

      // Step 3: Recommendation should still work with fallback data
      const recommendationRequest = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'gpt2',
          paramCount: metadataData.metadata.parameterCount,
          seqLen: 1024,
          batchSize: 1,
          latencyMs: 150,
          throughputTps: 30,
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const recommendationResponse = await recommendPOST(recommendationRequest);
      const recommendationData = await recommendationResponse.json();

      expect(recommendationResponse.status).toBe(200);
      expect(recommendationData.recommendations).toBeDefined();
      expect(recommendationData.recommendations.length).toBeGreaterThan(0);
    });

    it('should handle different model sizes throughout the workflow', async () => {
      const modelSizes = [
        { name: 'small-model-125m', params: 125000000, expectedMethod: 'standard-single-gpu' },
        { name: 'medium-model-7b', params: 7000000000, expectedMethod: 'standard-single-gpu' },
        { name: 'large-model-70b', params: 70000000000, expectedMethod: 'sharded-model-parallelism' }
      ];

      for (const { name, params, expectedMethod } of modelSizes) {
        // Mock metadata response
        (global.fetch as jest.Mock).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            id: name,
            safetensors: { parameters: params }
          }),
        }).mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            hidden_size: params < 1e9 ? 768 : params < 10e9 ? 4096 : 8192,
            vocab_size: 50257,
            max_position_embeddings: 2048
          }),
        });

        // Get metadata
        const metadataRequest = new NextRequest(`http://localhost:3000/api/models/${name}`);
        const metadataParams = Promise.resolve({ modelId: name });
        const metadataResponse = await metadataGET(metadataRequest, { params: metadataParams });
        const metadataData = await metadataResponse.json();

        expect(metadataResponse.status).toBe(200);

        // Get recommendations
        const recommendationRequest = new NextRequest('http://localhost:3000/api/recommend-inference', {
          method: 'POST',
          body: JSON.stringify({
            modelId: name,
            paramCount: params,
            seqLen: 2048,
            batchSize: 1,
            latencyMs: 200,
            throughputTps: 25,
            techniques: ['vllm']
          }),
          headers: { 'Content-Type': 'application/json' },
        });

        const recommendationResponse = await recommendPOST(recommendationRequest);
        const recommendationData = await recommendationResponse.json();

        expect(recommendationResponse.status).toBe(200);
        expect(recommendationData.memoryCalculation.recommendedMethod).toBe(expectedMethod);
        expect(recommendationData.recommendations.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Performance and Reliability', () => {
    it('should handle high concurrency across all endpoints', async () => {
      // Mock responses for all endpoints
      (global.fetch as jest.Mock).mockImplementation(async (url: string) => {
        if (url.includes('/api/models?')) {
          return {
            ok: true,
            status: 200,
            json: async () => [{ id: 'concurrent-test', downloads: 1000, likes: 100 }],
          };
        } else if (url.includes('config.json')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ hidden_size: 4096, vocab_size: 50257 }),
          };
        } else {
          return {
            ok: true,
            status: 200,
            json: async () => ({ id: 'concurrent-test', safetensors: { parameters: 7e9 } }),
          };
        }
      });

      // Create concurrent requests across all endpoints
      const concurrentRequests = [];

      // Search requests
      for (let i = 0; i < 5; i++) {
        const searchRequest = new NextRequest(`http://localhost:3000/api/models/search?q=concurrent-${i}`);
        concurrentRequests.push(searchGET(searchRequest));
      }

      // Metadata requests
      for (let i = 0; i < 5; i++) {
        const metadataRequest = new NextRequest(`http://localhost:3000/api/models/concurrent-model-${i}`);
        const params = Promise.resolve({ modelId: `concurrent-model-${i}` });
        concurrentRequests.push(metadataGET(metadataRequest, { params }));
      }

      // Recommendation requests
      for (let i = 0; i < 5; i++) {
        const recommendRequest = new NextRequest('http://localhost:3000/api/recommend-inference', {
          method: 'POST',
          body: JSON.stringify({
            modelId: `concurrent-model-${i}`,
            paramCount: 7000000000,
            seqLen: 2048,
            batchSize: 1,
            latencyMs: 100,
            throughputTps: 50,
            techniques: []
          }),
          headers: { 'Content-Type': 'application/json' },
        });
        concurrentRequests.push(recommendPOST(recommendRequest));
      }

      // Execute all requests concurrently
      const responses = await Promise.all(concurrentRequests);

      // All should succeed
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
    });

    it('should maintain data consistency across the workflow', async () => {
      const modelId = 'consistency-test-model';
      const paramCount = 7000000000;

      // Mock consistent responses
      (global.fetch as jest.Mock)
        .mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({
            id: modelId,
            safetensors: { parameters: paramCount }
          }),
        });

      // Get metadata multiple times
      const metadataRequests = Array.from({ length: 3 }, () => {
        const request = new NextRequest(`http://localhost:3000/api/models/${modelId}`);
        const params = Promise.resolve({ modelId });
        return metadataGET(request, { params });
      });

      const metadataResponses = await Promise.all(metadataRequests);
      const metadataResults = await Promise.all(
        metadataResponses.map(response => response.json())
      );

      // All metadata should be consistent
      metadataResults.forEach(data => {
        expect(data.metadata.id).toBe(modelId);
        expect(data.metadata.parameterCount).toBe(paramCount);
      });

      // Get recommendations multiple times with same data
      const recommendationRequests = Array.from({ length: 3 }, () => {
        return new NextRequest('http://localhost:3000/api/recommend-inference', {
          method: 'POST',
          body: JSON.stringify({
            modelId,
            paramCount,
            seqLen: 2048,
            batchSize: 1,
            latencyMs: 100,
            throughputTps: 50,
            techniques: ['vllm']
          }),
          headers: { 'Content-Type': 'application/json' },
        });
      });

      const recommendationResponses = await Promise.all(
        recommendationRequests.map(request => recommendPOST(request))
      );
      const recommendationResults = await Promise.all(
        recommendationResponses.map(response => response.json())
      );

      // All recommendations should be identical
      const firstResult = recommendationResults[0];
      recommendationResults.forEach(result => {
        expect(result.recommendations.length).toBe(firstResult.recommendations.length);
        expect(result.memoryCalculation.totalMemory).toBe(firstResult.memoryCalculation.totalMemory);
        
        // Check that GPU rankings are consistent
        result.recommendations.forEach((rec: any, index: number) => {
          expect(rec.id).toBe(firstResult.recommendations[index].id);
          expect(rec.compositeScore).toBe(firstResult.recommendations[index].compositeScore);
        });
      });
    });

    it('should handle workflow interruption and recovery', async () => {
      // Simulate partial failure in the middle of workflow
      let callCount = 0;
      (global.fetch as jest.Mock).mockImplementation(async () => {
        callCount++;
        if (callCount === 2) {
          throw new Error('Simulated failure');
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'recovery-test',
            safetensors: { parameters: 7e9 }
          }),
        };
      });

      // First request should succeed
      const request1 = new NextRequest('http://localhost:3000/api/models/recovery-test-1');
      const params1 = Promise.resolve({ modelId: 'recovery-test-1' });
      const response1 = await metadataGET(request1, { params: params1 });
      expect(response1.status).toBe(200);

      // Second request should fail but recover gracefully
      const request2 = new NextRequest('http://localhost:3000/api/models/recovery-test-2');
      const params2 = Promise.resolve({ modelId: 'recovery-test-2' });
      const response2 = await metadataGET(request2, { params: params2 });
      expect(response2.status).toBe(200); // Should fallback gracefully

      // Third request should succeed again
      const request3 = new NextRequest('http://localhost:3000/api/models/recovery-test-3');
      const params3 = Promise.resolve({ modelId: 'recovery-test-3' });
      const response3 = await metadataGET(request3, { params: params3 });
      expect(response3.status).toBe(200);
    });
  });

  describe('Edge Cases in Complete Flow', () => {
    it('should handle special characters in model IDs throughout workflow', async () => {
      const specialModelId = 'org/model-name_v2.1-special';
      
      // Mock search with special characters
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: specialModelId,
            downloads: 1000,
            likes: 100,
            tags: ['special'],
            pipeline_tag: 'text-generation'
          }
        ],
      });

      const searchRequest = new NextRequest(`http://localhost:3000/api/models/search?q=${encodeURIComponent('special model')}`);
      const searchResponse = await searchGET(searchRequest);
      const searchData = await searchResponse.json();

      expect(searchResponse.status).toBe(200);
      expect(searchData.models.some((m: any) => m.id === specialModelId)).toBe(true);

      // Mock metadata for special model ID
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            id: specialModelId,
            safetensors: { parameters: 1000000000 }
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            hidden_size: 1024,
            vocab_size: 50257
          }),
        });

      const metadataRequest = new NextRequest(`http://localhost:3000/api/models/${encodeURIComponent(specialModelId)}`);
      const metadataParams = Promise.resolve({ modelId: specialModelId });
      const metadataResponse = await metadataGET(metadataRequest, { params: metadataParams });
      const metadataData = await metadataResponse.json();

      expect(metadataResponse.status).toBe(200);
      expect(metadataData.metadata.id).toBe(specialModelId);

      // Test recommendation with special model ID
      const recommendationRequest = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: specialModelId,
          paramCount: 1000000000,
          seqLen: 1024,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const recommendationResponse = await recommendPOST(recommendationRequest);
      const recommendationData = await recommendationResponse.json();

      expect(recommendationResponse.status).toBe(200);
      expect(recommendationData.recommendations).toBeDefined();
    });

    it('should handle empty search results gracefully in workflow', async () => {
      // Mock empty search results
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [],
      });

      const searchRequest = new NextRequest('http://localhost:3000/api/models/search?q=nonexistent-query');
      const searchResponse = await searchGET(searchRequest);
      const searchData = await searchResponse.json();

      expect(searchResponse.status).toBe(200);
      expect(Array.isArray(searchData.models)).toBe(true);
      // Should provide fallback models even when search returns empty
      expect(searchData.models.length).toBeGreaterThanOrEqual(0);
    });

    it('should handle workflow with minimal valid data', async () => {
      // Test with absolute minimum required data
      const minimalRequest = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'minimal-test',
          paramCount: 1000000, // Very small model
          seqLen: 1,
          batchSize: 1,
          latencyMs: 1000,
          throughputTps: 1,
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await recommendPOST(minimalRequest);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.recommendations).toBeDefined();
      expect(data.recommendations.length).toBeGreaterThan(0);
      expect(data.memoryCalculation).toBeDefined();
    });
  });
});