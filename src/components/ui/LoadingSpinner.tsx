'use client';

import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  text?: string;
  showText?: boolean;
}

const sizeClasses = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
  xl: 'w-12 h-12'
};

const textSizeClasses = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
  xl: 'text-xl'
};

export function LoadingSpinner({ 
  size = 'md', 
  className, 
  text,
  showText = false 
}: LoadingSpinnerProps) {
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div className="flex flex-col items-center gap-3">
        {/* Spinner */}
        <div 
          className={cn(
            'border-2 border-primary border-t-transparent rounded-full animate-spin',
            sizeClasses[size]
          )}
          role="status"
          aria-label="Loading"
        />
        
        {/* Loading text */}
        {(showText || text) && (
          <div className={cn('text-muted-foreground', textSizeClasses[size])}>
            {text || 'Loading...'}
          </div>
        )}
      </div>
    </div>
  );
}

// Inline spinner for buttons and small spaces
export function InlineSpinner({ 
  size = 'sm', 
  className 
}: Pick<LoadingSpinnerProps, 'size' | 'className'>) {
  return (
    <div 
      className={cn(
        'border-2 border-current border-t-transparent rounded-full animate-spin',
        sizeClasses[size],
        className
      )}
      role="status"
      aria-label="Loading"
    />
  );
}

// Full page loading overlay
export function LoadingOverlay({ 
  text = 'Loading...', 
  className 
}: Pick<LoadingSpinnerProps, 'text' | 'className'>) {
  return (
    <div className={cn(
      'fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center',
      className
    )}>
      <div className="bg-card border border-border rounded-lg p-8 shadow-lg">
        <LoadingSpinner size="lg" text={text} showText />
      </div>
    </div>
  );
}

// Card loading skeleton
export function LoadingSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('animate-pulse', className)}>
      <div className="space-y-4">
        {/* Header skeleton */}
        <div className="flex items-center gap-3">
          <div className="w-16 h-6 bg-muted rounded-full"></div>
          <div className="w-20 h-4 bg-muted rounded"></div>
        </div>
        <div className="w-48 h-6 bg-muted rounded"></div>

        {/* Content skeleton */}
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="text-center">
              <div className="w-16 h-8 bg-muted rounded mx-auto mb-1"></div>
              <div className="w-12 h-3 bg-muted rounded mx-auto"></div>
            </div>
          ))}
        </div>

        {/* Text skeleton */}
        <div className="space-y-2">
          <div className="w-full h-4 bg-muted rounded"></div>
          <div className="w-3/4 h-4 bg-muted rounded"></div>
          <div className="w-1/2 h-4 bg-muted rounded"></div>
        </div>
      </div>
    </div>
  );
}