import { GPURecommendation } from '@/types';
import { GPUCard } from '@/components/ui/GPUCard';
import { LoadingSpinner, LoadingSkeleton } from '@/components/ui/LoadingSpinner';

interface ResultsSectionProps {
  recommendations: GPURecommendation[];
  isLoading?: boolean;
  error?: string | null;
}

export function ResultsSection({ recommendations, isLoading = false, error }: ResultsSectionProps) {
  if (error) {
    return (
      <div 
        className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6"
        role="alert"
        aria-labelledby="error-heading"
      >
        <div className="flex items-center gap-3 mb-2">
          <svg 
            className="w-5 h-5 text-red-500" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 id="error-heading" className="font-medium text-red-800 dark:text-red-300">Error Getting Recommendations</h3>
        </div>
        <p className="text-red-700 dark:text-red-400 mb-4">{error}</p>
        
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3" role="group" aria-label="Error recovery actions">
          <button 
            onClick={() => window.location.reload()} 
            className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 min-h-[44px] touch-manipulation"
            aria-describedby="refresh-help"
          >
            Refresh Page
          </button>
          
          <button 
            onClick={() => {
              // Clear error and allow user to try again
              window.dispatchEvent(new CustomEvent('clearError'));
            }}
            className="px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 min-h-[44px] touch-manipulation"
            aria-describedby="retry-help"
          >
            Try Again
          </button>
        </div>
        
        <div className="mt-4 p-3 bg-red-100 dark:bg-red-900/40 rounded-lg" role="complementary" aria-labelledby="troubleshooting-heading">
          <p id="troubleshooting-heading" className="text-xs text-red-600 dark:text-red-400">
            <span aria-hidden="true">💡</span> <strong>Troubleshooting tips:</strong>
          </p>
          <ul className="text-xs text-red-600 dark:text-red-400 mt-1 space-y-1" role="list">
            <li role="listitem">• Check your internet connection</li>
            <li role="listitem">• Verify your model parameters are valid</li>
            <li role="listitem">• Try reducing the sequence length or batch size</li>
            <li role="listitem">• Wait a moment and try again if the service is busy</li>
          </ul>
        </div>
        
        {/* Hidden help text for screen readers */}
        <div className="sr-only">
          <p id="refresh-help">Refreshes the entire page to reset the application</p>
          <p id="retry-help">Clears the current error and allows you to submit the form again</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading GPU recommendations">
        {/* Loading header */}
        <div className="text-center py-8">
          <LoadingSpinner 
            size="xl" 
            text="Analyzing Your Requirements" 
            showText 
            className="mb-4"
          />
          <p className="text-muted-foreground">
            Computing memory requirements, scoring GPUs, and finding the best matches...
          </p>
        </div>

        {/* Loading skeleton cards */}
        <div className="space-y-4" aria-label="Loading recommendation cards">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card border border-border rounded-lg p-6" aria-label={`Loading recommendation ${i}`}>
              <LoadingSkeleton />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div className="text-center py-12" role="status" aria-label="No recommendations available">
        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4" aria-hidden="true">
          <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-foreground mb-2">Ready for Recommendations</h3>
        <p className="text-muted-foreground max-w-md mx-auto">
          Fill out the form on the left with your model specifications and performance requirements 
          to get personalized GPU recommendations for your LLM inference workload.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" role="region" aria-labelledby="recommendations-heading">
      {/* Results header */}
      <header className="text-center pb-4 border-b border-border">
        <h3 id="recommendations-heading" className="text-xl font-semibold text-foreground mb-2">
          Top {recommendations.length} GPU Recommendations
        </h3>
        <p className="text-sm text-muted-foreground">
          Ranked by composite score based on your requirements
        </p>
      </header>

      {/* GPU Cards */}
      <div className="space-y-4" role="list" aria-label="GPU recommendation cards">
        {recommendations.map((recommendation, index) => (
          <div key={recommendation.id} role="listitem">
            <GPUCard
              recommendation={recommendation}
              rank={index + 1}
            />
          </div>
        ))}
      </div>

      {/* Footer info */}
      <aside className="bg-muted/30 rounded-lg p-4 text-center" role="complementary" aria-label="Additional information">
        <p className="text-sm text-muted-foreground">
          <span aria-hidden="true">💡</span> <strong>Tip:</strong> These recommendations are based on your specific requirements. 
          Adjust your parameters to see different options.
        </p>
      </aside>
    </div>
  );
}