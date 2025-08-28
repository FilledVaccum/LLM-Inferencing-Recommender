'use client';

import { useState } from 'react';
import { HeroSection } from '@/components/layout/HeroSection';
import { InputForm } from '@/components/forms/InputForm';
import { ResultsSection } from '@/components/layout/ResultsSection';
import { InferenceRequest, GPURecommendation } from '@/types';
import { FormErrorBoundary, ResultsErrorBoundary } from '@/components/ui/ErrorBoundary';
import { NetworkStatus } from '@/components/ui/NetworkStatus';
import { apiCall, parseError, logError } from '@/utils/errorHandling';

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<GPURecommendation[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleFormSubmit = async (request: InferenceRequest): Promise<void> => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Use the API call utility with proper error handling
      const response = await apiCall<{ recommendations: GPURecommendation[] }>(
        '/api/recommend-inference',
        {
          method: 'POST',
          body: JSON.stringify(request)
        },
        15000 // 15 second timeout for complex calculations
      );
      
      setRecommendations(response.recommendations || []);
      
    } catch (err) {
      const appError = parseError(err);
      setError(appError.message);
      logError(appError, 'form_submission');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Skip to main content link for keyboard users */}
      <a 
        href="#main-content" 
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-lg z-50 focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      
      {/* Network Status Indicator */}
      <NetworkStatus />
      
      <main id="main-content" className="container mx-auto px-4 py-8 max-w-6xl" role="main">
        {/* Hero Section */}
        <header className="mb-12" role="banner">
          <HeroSection />
        </header>

        {/* Main Content Area */}
        <section className="grid lg:grid-cols-2 gap-4 md:gap-6 lg:gap-8" aria-label="GPU recommendation tool">
          {/* Input Form Section */}
          <div className="bg-card border border-border rounded-lg p-4 md:p-6" role="region" aria-labelledby="form-heading">
            <h2 id="form-heading" className="text-xl md:text-2xl font-semibold text-card-foreground mb-4 md:mb-6">
              Model Configuration
            </h2>
            <FormErrorBoundary>
              <InputForm 
                onSubmit={handleFormSubmit}
                isLoading={isLoading}
              />
            </FormErrorBoundary>
          </div>

          {/* Results Section */}
          <div className="bg-card border border-border rounded-lg p-4 md:p-6" role="region" aria-labelledby="results-heading" aria-live="polite">
            <h2 id="results-heading" className="text-xl md:text-2xl font-semibold text-card-foreground mb-4 md:mb-6">
              GPU Recommendations
            </h2>
            <ResultsErrorBoundary>
              <ResultsSection
                recommendations={recommendations}
                isLoading={isLoading}
                error={error}
              />
            </ResultsErrorBoundary>
          </div>
        </section>
      </main>
    </div>
  );
}