import React from 'react';
import { render, screen } from '@testing-library/react';
import { GPUCard } from '../../src/components/ui/GPUCard';
import { GPURecommendation } from '../../src/types';

describe('GPUCard', () => {
  const mockRecommendation: GPURecommendation = {
    id: 'test-gpu',
    name: 'NVIDIA A100 80GB',
    vendor: 'NVIDIA',
    estimatedCost: 3.06,
    latency: 85,
    throughput: 120,
    memory: 80,
    memoryBandwidth: 2039,
    fp16Tflops: 312,
    int8Tflops: 624,
    rationale: 'Best balance of performance and cost for large language models',
    compositeScore: 0.85,
    awsServices: [
      {
        service: 'Amazon EC2 P4d',
        reasoning: 'Optimized for ML training and inference with high memory bandwidth',
        costEffectiveness: 0.8
      },
      {
        service: 'Amazon SageMaker',
        reasoning: 'Managed service with built-in optimization for ML workloads',
        costEffectiveness: 0.7
      }
    ]
  };

  describe('Rendering', () => {
    it('should render GPU card with all basic information', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      expect(screen.getByText('NVIDIA A100 80GB')).toBeInTheDocument();
      expect(screen.getByText('NVIDIA')).toBeInTheDocument();
      expect(screen.getByText('Rank 1')).toBeInTheDocument();
      expect(screen.getByText('$3.06')).toBeInTheDocument();
      expect(screen.getByText('85ms')).toBeInTheDocument();
      expect(screen.getByText('120')).toBeInTheDocument();
    });

    it('should display technical specifications', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      expect(screen.getByText('Technical Specifications')).toBeInTheDocument();
      expect(screen.getByText('80 GB')).toBeInTheDocument(); // Memory
      expect(screen.getByText('2,039 GB/s')).toBeInTheDocument(); // Bandwidth
      expect(screen.getByText('312.0')).toBeInTheDocument(); // FP16 TFLOPS
      expect(screen.getByText('624.0')).toBeInTheDocument(); // INT8 TFLOPS
    });

    it('should display rationale section', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      expect(screen.getByText('Why this GPU?')).toBeInTheDocument();
      expect(screen.getByText('Best balance of performance and cost for large language models')).toBeInTheDocument();
    });

    it('should display AWS services when available', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      expect(screen.getByText('Recommended AWS Services')).toBeInTheDocument();
      expect(screen.getByText('Amazon EC2 P4d')).toBeInTheDocument();
      expect(screen.getByText('Amazon SageMaker')).toBeInTheDocument();
      expect(screen.getByText('Cost Score: 80%')).toBeInTheDocument();
      expect(screen.getByText('Cost Score: 70%')).toBeInTheDocument();
    });

    it('should not display AWS services section when not available', () => {
      const recommendationWithoutAWS = { ...mockRecommendation, awsServices: undefined };
      render(<GPUCard recommendation={recommendationWithoutAWS} rank={1} />);
      
      expect(screen.queryByText('Recommended AWS Services')).not.toBeInTheDocument();
    });

    it('should not display AWS services section when empty array', () => {
      const recommendationWithEmptyAWS = { ...mockRecommendation, awsServices: [] };
      render(<GPUCard recommendation={recommendationWithEmptyAWS} rank={1} />);
      
      expect(screen.queryByText('Recommended AWS Services')).not.toBeInTheDocument();
    });
  });

  describe('Rank Display', () => {
    it('should display gold medal for rank 1', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const rankBadge = screen.getByText('🥇 Rank 1');
      expect(rankBadge).toBeInTheDocument();
      expect(rankBadge).toHaveClass('bg-yellow-100', 'text-yellow-800');
    });

    it('should display silver medal for rank 2', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={2} />);
      
      const rankBadge = screen.getByText('🥈 Rank 2');
      expect(rankBadge).toBeInTheDocument();
      expect(rankBadge).toHaveClass('bg-gray-100', 'text-gray-800');
    });

    it('should display bronze medal for rank 3', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={3} />);
      
      const rankBadge = screen.getByText('🥉 Rank 3');
      expect(rankBadge).toBeInTheDocument();
      expect(rankBadge).toHaveClass('bg-orange-100', 'text-orange-800');
    });

    it('should display number for ranks beyond 3', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={4} />);
      
      const rankBadge = screen.getByText('#4 Rank 4');
      expect(rankBadge).toBeInTheDocument();
      expect(rankBadge).toHaveClass('bg-muted', 'text-muted-foreground');
    });
  });

  describe('Number Formatting', () => {
    it('should format currency correctly', () => {
      const recommendation = { ...mockRecommendation, estimatedCost: 1.234 };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('$1.23')).toBeInTheDocument();
    });

    it('should format large numbers with commas', () => {
      const recommendation = { 
        ...mockRecommendation, 
        memoryBandwidth: 12345,
        fp16Tflops: 1234.5
      };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('12,345 GB/s')).toBeInTheDocument();
      expect(screen.getByText('1,234.5')).toBeInTheDocument();
    });

    it('should format integers without decimals for latency and throughput', () => {
      const recommendation = { 
        ...mockRecommendation, 
        latency: 85.7,
        throughput: 120.3
      };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('86ms')).toBeInTheDocument(); // Rounded
      expect(screen.getByText('120')).toBeInTheDocument(); // Rounded
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels and roles', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const article = screen.getByRole('article');
      expect(article).toHaveAttribute('aria-labelledby', 'gpu-1-name');
      expect(article).toHaveAttribute('aria-describedby', 'gpu-1-rationale');
    });

    it('should have proper heading structure', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const mainHeading = screen.getByRole('heading', { level: 3 });
      expect(mainHeading).toHaveTextContent('NVIDIA A100 80GB');
      expect(mainHeading).toHaveAttribute('id', 'gpu-1-name');
      
      const subHeadings = screen.getAllByRole('heading', { level: 4 });
      expect(subHeadings).toHaveLength(3); // Technical Specs, Why this GPU?, AWS Services
    });

    it('should have proper ARIA labels for metrics', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const costElement = screen.getByLabelText('Estimated cost: $3.06 per hour');
      expect(costElement).toBeInTheDocument();
      
      const latencyElement = screen.getByLabelText('Latency: 85 milliseconds');
      expect(latencyElement).toBeInTheDocument();
      
      const throughputElement = screen.getByLabelText('Throughput: 120 tokens per second');
      expect(throughputElement).toBeInTheDocument();
    });

    it('should have proper list structure for AWS services', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const servicesList = screen.getByRole('list');
      expect(servicesList).toBeInTheDocument();
      
      const serviceItems = screen.getAllByRole('listitem');
      expect(serviceItems).toHaveLength(2);
    });

    it('should have proper section labels', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const metricsSection = screen.getByLabelText('Key performance metrics');
      expect(metricsSection).toBeInTheDocument();
      
      const specsSection = screen.getByLabelText(/technical specifications/i);
      expect(specsSection).toBeInTheDocument();
    });

    it('should have proper rank announcement', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const rankElement = screen.getByLabelText('Ranked number 1');
      expect(rankElement).toBeInTheDocument();
    });
  });

  describe('Responsive Design', () => {
    it('should have responsive classes for different screen sizes', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const article = screen.getByRole('article');
      expect(article).toHaveClass('p-4', 'md:p-6');
      
      const mainHeading = screen.getByRole('heading', { level: 3 });
      expect(mainHeading).toHaveClass('text-lg', 'sm:text-xl');
    });

    it('should have responsive grid layouts', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const metricsGrid = screen.getByLabelText('Key performance metrics');
      expect(metricsGrid).toHaveClass('grid-cols-3');
      
      const specsGrid = screen.getByText('Technical Specifications').parentElement?.querySelector('dl');
      expect(specsGrid).toHaveClass('grid-cols-1', 'sm:grid-cols-2');
    });
  });

  describe('Dark Mode Support', () => {
    it('should have dark mode classes', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const rankBadge = screen.getByText('🥇 Rank 1');
      expect(rankBadge).toHaveClass('dark:bg-yellow-900/30', 'dark:text-yellow-400');
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero values gracefully', () => {
      const recommendation = { 
        ...mockRecommendation, 
        estimatedCost: 0,
        latency: 0,
        throughput: 0,
        memory: 0,
        memoryBandwidth: 0,
        fp16Tflops: 0,
        int8Tflops: 0
      };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('$0.00')).toBeInTheDocument();
      expect(screen.getByText('0ms')).toBeInTheDocument();
      expect(screen.getByText('0')).toBeInTheDocument();
      expect(screen.getByText('0 GB')).toBeInTheDocument();
      expect(screen.getByText('0 GB/s')).toBeInTheDocument();
      expect(screen.getByText('0.0')).toBeInTheDocument();
    });

    it('should handle very large numbers', () => {
      const recommendation = { 
        ...mockRecommendation, 
        estimatedCost: 999.999,
        latency: 9999,
        throughput: 99999,
        memory: 9999,
        memoryBandwidth: 99999,
        fp16Tflops: 9999.9,
        int8Tflops: 99999.9
      };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('$1,000.00')).toBeInTheDocument();
      expect(screen.getByText('9,999ms')).toBeInTheDocument();
      expect(screen.getByText('99,999')).toBeInTheDocument();
      expect(screen.getByText('9,999 GB')).toBeInTheDocument();
      expect(screen.getByText('99,999 GB/s')).toBeInTheDocument();
      expect(screen.getByText('9,999.9')).toBeInTheDocument();
      expect(screen.getByText('100,000.0')).toBeInTheDocument();
    });

    it('should handle missing rationale', () => {
      const recommendation = { ...mockRecommendation, rationale: '' };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('Why this GPU?')).toBeInTheDocument();
      // Should still render the section even with empty rationale
    });

    it('should handle long GPU names', () => {
      const recommendation = { 
        ...mockRecommendation, 
        name: 'Very Long GPU Name That Might Wrap To Multiple Lines In Some Cases'
      };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('Very Long GPU Name That Might Wrap To Multiple Lines In Some Cases')).toBeInTheDocument();
    });

    it('should handle AWS services with zero cost effectiveness', () => {
      const recommendation = {
        ...mockRecommendation,
        awsServices: [{
          service: 'Test Service',
          reasoning: 'Test reasoning',
          costEffectiveness: 0,
          performanceAlignment: 0.5
        }]
      };
      render(<GPUCard recommendation={recommendation} rank={1} />);
      
      expect(screen.getByText('Cost Score: 0%')).toBeInTheDocument();
    });
  });

  describe('Hover and Focus States', () => {
    it('should have hover and focus styles', () => {
      render(<GPUCard recommendation={mockRecommendation} rank={1} />);
      
      const article = screen.getByRole('article');
      expect(article).toHaveClass('hover:shadow-lg', 'focus-within:ring-2');
    });
  });
});