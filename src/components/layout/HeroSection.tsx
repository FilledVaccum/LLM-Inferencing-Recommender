import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function HeroSection() {
  return (
    <div className="relative">
      {/* Theme toggle positioned in top right */}
      <nav className="absolute top-0 right-0" aria-label="Theme settings">
        <ThemeToggle />
      </nav>
      
      {/* Hero content */}
      <div className="text-center px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 leading-tight">
          LLM Inference GPU Recommender
        </h1>
        <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
          Find the optimal GPU configuration for your large language model inference workloads. 
          Get personalized recommendations based on your model specifications, performance requirements, 
          and optimization preferences.
        </p>
      </div>
    </div>
  );
}