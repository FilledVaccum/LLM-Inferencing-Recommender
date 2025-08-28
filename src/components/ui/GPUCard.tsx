import { GPURecommendation } from '@/types';

interface GPUCardProps {
  recommendation: GPURecommendation;
  rank: number;
}

export function GPUCard({ recommendation, rank }: GPUCardProps) {
  const {
    name,
    vendor,
    estimatedCost,
    latency,
    throughput,
    memory,
    memoryBandwidth,
    fp16Tflops,
    int8Tflops,
    rationale,
    awsServices
  } = recommendation;

  const getRankBadgeColor = (rank: number) => {
    switch (rank) {
      case 1: return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800';
      case 2: return 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/30 dark:text-gray-400 dark:border-gray-800';
      case 3: return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return `#${rank}`;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 3
    }).format(amount);
  };

  const formatNumber = (num: number, decimals: number = 1) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(num);
  };

  return (
    <article 
      className="bg-card border border-border rounded-lg p-4 md:p-6 hover:shadow-lg transition-shadow focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
      role="article"
      aria-labelledby={`gpu-${rank}-name`}
      aria-describedby={`gpu-${rank}-rationale`}
    >
      {/* Header with rank and GPU name */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between mb-3 md:mb-4">
        <div className="flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-2">
            <span 
              className={`inline-flex items-center px-2 sm:px-2.5 py-1 rounded-full text-xs sm:text-sm font-medium border ${getRankBadgeColor(rank)} w-fit`}
              aria-label={`Ranked number ${rank}`}
            >
              <span aria-hidden="true">{getRankIcon(rank)}</span> Rank {rank}
            </span>
            <span className="text-xs sm:text-sm text-muted-foreground" aria-label={`Vendor: ${vendor}`}>{vendor}</span>
          </div>
          <h3 id={`gpu-${rank}-name`} className="text-lg sm:text-xl font-semibold text-card-foreground leading-tight">{name}</h3>
        </div>
      </header>

      {/* Priority Metrics */}
      <section className="grid grid-cols-3 gap-2 sm:gap-3 md:gap-4 mb-4 md:mb-6" aria-label="Key performance metrics">
        <div className="text-center">
          <div 
            className="text-lg sm:text-xl md:text-2xl font-bold text-green-600 dark:text-green-400 leading-tight"
            aria-label={`Estimated cost: ${formatCurrency(estimatedCost)} per hour`}
          >
            {formatCurrency(estimatedCost)}
          </div>
          <div className="text-xs text-muted-foreground" aria-hidden="true">per hour</div>
        </div>
        <div className="text-center">
          <div 
            className="text-lg sm:text-xl md:text-2xl font-bold text-blue-600 dark:text-blue-400 leading-tight"
            aria-label={`Latency: ${formatNumber(latency, 0)} milliseconds`}
          >
            {formatNumber(latency, 0)}ms
          </div>
          <div className="text-xs text-muted-foreground" aria-hidden="true">latency</div>
        </div>
        <div className="text-center">
          <div 
            className="text-lg sm:text-xl md:text-2xl font-bold text-purple-600 dark:text-purple-400 leading-tight"
            aria-label={`Throughput: ${formatNumber(throughput, 0)} tokens per second`}
          >
            {formatNumber(throughput, 0)}
          </div>
          <div className="text-xs text-muted-foreground" aria-hidden="true">tokens/sec</div>
        </div>
      </section>

      {/* Secondary Metrics */}
      <section className="bg-muted/30 rounded-lg p-3 md:p-4 mb-3 md:mb-4" aria-labelledby={`gpu-${rank}-specs`}>
        <h4 id={`gpu-${rank}-specs`} className="text-sm font-medium text-foreground mb-2 md:mb-3">Technical Specifications</h4>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Memory:</dt>
            <dd className="font-medium">{formatNumber(memory, 0)} GB</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Bandwidth:</dt>
            <dd className="font-medium">{formatNumber(memoryBandwidth, 0)} GB/s</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">FP16 TFLOPS:</dt>
            <dd className="font-medium">{formatNumber(fp16Tflops)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">INT8 TFLOPS:</dt>
            <dd className="font-medium">{formatNumber(int8Tflops)}</dd>
          </div>
        </dl>
      </section>

      {/* Rationale */}
      <section className="mb-4" aria-labelledby={`gpu-${rank}-rationale-heading`}>
        <h4 id={`gpu-${rank}-rationale-heading`} className="text-sm font-medium text-foreground mb-2">Why this GPU?</h4>
        <p id={`gpu-${rank}-rationale`} className="text-sm text-muted-foreground leading-relaxed">{rationale}</p>
      </section>

      {/* AWS Services (if available) */}
      {awsServices && awsServices.length > 0 && (
        <section className="border-t border-border pt-3 md:pt-4" aria-labelledby={`gpu-${rank}-aws-services`}>
          <h4 id={`gpu-${rank}-aws-services`} className="text-sm font-medium text-foreground mb-2">Recommended AWS Services</h4>
          <ul className="space-y-2" role="list">
            {awsServices.map((service, index) => (
              <li key={index} className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2 md:p-3" role="listitem">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-1 gap-1">
                  <span className="font-medium text-blue-900 dark:text-blue-300 text-sm">{service.service}</span>
                  <span 
                    className="text-xs text-blue-600 dark:text-blue-400 w-fit"
                    aria-label={`Cost effectiveness score: ${formatNumber(service.costEffectiveness * 100, 0)} percent`}
                  >
                    Cost Score: {formatNumber(service.costEffectiveness * 100, 0)}%
                  </span>
                </div>
                <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">{service.reasoning}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}