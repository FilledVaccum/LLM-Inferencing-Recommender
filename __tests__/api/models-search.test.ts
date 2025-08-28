/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/models/search/route';

// Mock fetch globally
global.fetch = jest.fn();

describe('/api/models/search', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  it('should return error for missing query parameter', async () => {
    const request = new NextRequest('http://localhost:3000/api/models/search');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Bad Request');
    expect(data.message).toBe('Query parameter "q" is required');
  });

  it('should return error for query too short', async () => {
    const request = new NextRequest('http://localhost:3000/api/models/search?q=a');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toBe('Bad Request');
    expect(data.message).toBe('Query must be at least 2 characters long');
  });

  it('should return fallback models when Hugging Face API fails', async () => {
    (global.fetch as jest.Mock).mockRejectedValue(new Error('API Error'));

    const request = new NextRequest('http://localhost:3000/api/models/search?q=llama');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.models).toBeDefined();
    expect(Array.isArray(data.models)).toBe(true);
    expect(data.cached).toBe(false);
  });

  it('should return successful response with mocked Hugging Face data', async () => {
    const mockModels = [
      {
        id: 'meta-llama/Llama-2-7b-hf',
        downloads: 1000000,
        likes: 5000,
        tags: ['llama', '7b'],
        pipeline_tag: 'text-generation'
      }
    ];

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => mockModels,
    });

    const request = new NextRequest('http://localhost:3000/api/models/search?q=unique-test-query');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.models).toBeDefined();
    expect(data.models.length).toBeGreaterThan(0);
    expect(data.cached).toBe(false);
    expect(data.timestamp).toBeDefined();
  });

  it('should return cached results on subsequent requests', async () => {
    const mockModels = [
      {
        id: 'meta-llama/Llama-2-7b-hf',
        downloads: 1000000,
        likes: 5000,
        tags: ['llama', '7b'],
        pipeline_tag: 'text-generation'
      }
    ];

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => mockModels,
    });

    // First request
    const request1 = new NextRequest('http://localhost:3000/api/models/search?q=cache-test-query');
    await GET(request1);

    // Second request should be cached
    const request2 = new NextRequest('http://localhost:3000/api/models/search?q=cache-test-query');
    const response2 = await GET(request2);
    const data2 = await response2.json();

    expect(response2.status).toBe(200);
    expect(data2.cached).toBe(true);
  });
});