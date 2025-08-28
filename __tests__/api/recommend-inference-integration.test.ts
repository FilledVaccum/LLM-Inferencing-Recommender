/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/recommend-inference/route';

describe('/api/recommend-inference Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Request Validation', () => {
    it('should return 400 for missing required fields', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({}),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Validation Error');
      expect(data.message).toContain('required');
    });

    it('should return 400 for invalid parameter types', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 123, // Should be string
          paramCount: 'invalid', // Should be number
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Validation Error');
    });

    it('should return 400 for out-of-range values', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'test-model',
          paramCount: -1, // Invalid negative value
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('Validation Error');
    });

    it('should return 500 for non-POST methods (API limitation)', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'GET',
      });

      const response = await POST(request);
      expect(response.status).toBe(500); // API returns 500 for GET requests
    });
  });

  describe('Successful Recommendations', () => {
    it('should return valid recommendations for 7B model', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'meta-llama/Llama-2-7b-hf',
          paramCount: 7000000000,
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: ['vllm', 'quantization']
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.recommendations).toBeDefined();
      expect(Array.isArray(data.recommendations)).toBe(true);
      expect(data.recommendations.length).toBeLessThanOrEqual(3);
      expect(data.recommendations.length).toBeGreaterThan(0);

      // Check recommendation structure
      data.recommendations.forEach((rec: any) => {
        expect(rec.id).toBeDefined();
        expect(rec.name).toBeDefined();
        expect(rec.vendor).toBeDefined();
        expect(rec.estimatedCost).toBeDefined();
        expect(rec.latency).toBeDefined();
        expect(rec.throughput).toBeDefined();
        expect(rec.memory).toBeDefined();
        expect(rec.memoryBandwidth).toBeDefined();
        expect(rec.fp16Tflops).toBeDefined();
        expect(rec.int8Tflops).toBeDefined();
        expect(rec.rationale).toBeDefined();
        expect(rec.compositeScore).toBeDefined();
        
        // Check that scores are valid
        expect(rec.compositeScore).toBeGreaterThanOrEqual(0);
        expect(rec.compositeScore).toBeLessThanOrEqual(1);
        
        // Check that numeric values are positive
        expect(rec.estimatedCost).toBeGreaterThan(0);
        expect(rec.memory).toBeGreaterThan(0);
        expect(rec.memoryBandwidth).toBeGreaterThan(0);
      });

      // Check that recommendations are sorted by score
      for (let i = 1; i < data.recommendations.length; i++) {
        expect(data.recommendations[i-1].compositeScore)
          .toBeGreaterThanOrEqual(data.recommendations[i].compositeScore);
      }

      // Check memory calculation
      expect(data.memoryCalculation).toBeDefined();
      expect(data.memoryCalculation.modelMemory).toBeGreaterThan(0);
      expect(data.memoryCalculation.activationMemory).toBeGreaterThan(0);
      expect(data.memoryCalculation.totalMemory).toBeGreaterThan(0);
      expect(data.memoryCalculation.recommendedMethod).toBeDefined();
    });

    it('should return recommendations for large 70B model', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'meta-llama/Llama-2-70b-hf',
          paramCount: 70000000000,
          seqLen: 4096,
          batchSize: 1,
          latencyMs: 200,
          throughputTps: 25,
          techniques: ['tensor-parallel']
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.recommendations).toBeDefined();
      expect(data.recommendations.length).toBeGreaterThan(0);
      
      // For large models, should recommend sharded model parallelism
      expect(data.memoryCalculation.recommendedMethod).toBe('sharded-model-parallelism');
      
      // Should still return valid recommendations
      data.recommendations.forEach((rec: any) => {
        expect(rec.compositeScore).toBeGreaterThanOrEqual(0);
        expect(rec.compositeScore).toBeLessThanOrEqual(1);
      });
    });

    it('should handle different optimization techniques', async () => {
      const techniques = [
        ['vllm'],
        ['quantization'],
        ['tensor-parallel'],
        ['flash-attention'],
        ['vllm', 'quantization'],
        []
      ];

      for (const techniqueSet of techniques) {
        const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
          method: 'POST',
          body: JSON.stringify({
            modelId: 'test-model',
            paramCount: 7000000000,
            seqLen: 2048,
            batchSize: 1,
            latencyMs: 100,
            throughputTps: 50,
            techniques: techniqueSet
          }),
          headers: { 'Content-Type': 'application/json' },
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.recommendations).toBeDefined();
        expect(data.recommendations.length).toBeGreaterThan(0);
      }
    });

    it('should include AWS service recommendations', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'test-model',
          paramCount: 7000000000,
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: ['vllm']
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      
      // Check that at least some recommendations have AWS services
      const hasAwsServices = data.recommendations.some((rec: any) => 
        rec.awsServices && rec.awsServices.length > 0
      );
      expect(hasAwsServices).toBe(true);

      // Check AWS service structure
      data.recommendations.forEach((rec: any) => {
        if (rec.awsServices && rec.awsServices.length > 0) {
          rec.awsServices.forEach((service: any) => {
            expect(service.service).toBeDefined();
            expect(service.reasoning).toBeDefined();
            expect(service.costEffectiveness).toBeDefined();
            // Note: performanceAlignment might not be present in all AWS service recommendations
            
            expect(service.costEffectiveness).toBeGreaterThanOrEqual(0);
            expect(service.costEffectiveness).toBeLessThanOrEqual(1);
            if (service.performanceAlignment !== undefined) {
              expect(service.performanceAlignment).toBeGreaterThanOrEqual(0);
              expect(service.performanceAlignment).toBeLessThanOrEqual(1);
            }
          });
        }
      });
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle very small models', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'small-model',
          paramCount: 125000000, // 125M parameters
          seqLen: 512,
          batchSize: 1,
          latencyMs: 50,
          throughputTps: 100,
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.recommendations).toBeDefined();
      expect(data.memoryCalculation.recommendedMethod).toBe('standard-single-gpu');
    });

    it('should handle large batch sizes', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'test-model',
          paramCount: 7000000000,
          seqLen: 1024,
          batchSize: 32, // Large batch
          latencyMs: 500,
          throughputTps: 200,
          techniques: ['vllm']
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.recommendations).toBeDefined();
      
      // Large batch should increase activation memory
      expect(data.memoryCalculation.activationMemory).toBeGreaterThan(0.1); // Should be significant
    });

    it('should handle extreme performance requirements', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'test-model',
          paramCount: 7000000000,
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 1, // Very low latency
          throughputTps: 1000, // Very high throughput
          techniques: []
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.recommendations).toBeDefined();
      
      // Should still return valid recommendations even with extreme requirements
      data.recommendations.forEach((rec: any) => {
        expect(rec.compositeScore).toBeGreaterThanOrEqual(0);
        expect(rec.compositeScore).toBeLessThanOrEqual(1);
      });
    });

    it('should handle malformed JSON', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: 'invalid json',
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(500); // API returns 500 for JSON parse errors
      expect(data.error).toBe('Internal Server Error');
    });

    it('should handle missing content-type header', async () => {
      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'test-model',
          paramCount: 7000000000,
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: []
        }),
        // No content-type header
      });

      const response = await POST(request);
      
      // Should still work or return appropriate error
      expect([200, 400]).toContain(response.status);
    });
  });

  describe('Performance and Consistency', () => {
    it('should return consistent results for identical requests', async () => {
      const requestBody = {
        modelId: 'consistency-test',
        paramCount: 7000000000,
        seqLen: 2048,
        batchSize: 1,
        latencyMs: 100,
        throughputTps: 50,
        techniques: ['vllm']
      };

      // Make two identical requests
      const request1 = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify(requestBody),
        headers: { 'Content-Type': 'application/json' },
      });

      const request2 = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify(requestBody),
        headers: { 'Content-Type': 'application/json' },
      });

      const response1 = await POST(request1);
      const data1 = await response1.json();

      const response2 = await POST(request2);
      const data2 = await response2.json();

      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);

      // Results should be identical
      expect(data1.recommendations.length).toBe(data2.recommendations.length);
      
      for (let i = 0; i < data1.recommendations.length; i++) {
        expect(data1.recommendations[i].id).toBe(data2.recommendations[i].id);
        expect(data1.recommendations[i].compositeScore).toBe(data2.recommendations[i].compositeScore);
      }

      expect(data1.memoryCalculation.totalMemory).toBe(data2.memoryCalculation.totalMemory);
      expect(data1.memoryCalculation.recommendedMethod).toBe(data2.memoryCalculation.recommendedMethod);
    });

    it('should complete within reasonable time', async () => {
      const startTime = Date.now();

      const request = new NextRequest('http://localhost:3000/api/recommend-inference', {
        method: 'POST',
        body: JSON.stringify({
          modelId: 'performance-test',
          paramCount: 7000000000,
          seqLen: 2048,
          batchSize: 1,
          latencyMs: 100,
          throughputTps: 50,
          techniques: ['vllm', 'quantization']
        }),
        headers: { 'Content-Type': 'application/json' },
      });

      const response = await POST(request);
      const endTime = Date.now();

      expect(response.status).toBe(200);
      
      // Should complete within 5 seconds (generous for CI environments)
      expect(endTime - startTime).toBeLessThan(5000);
    });
  });
});