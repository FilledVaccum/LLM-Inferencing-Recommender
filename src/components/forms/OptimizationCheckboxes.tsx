import { OptimizationTechnique } from '@/types';

interface OptimizationCheckboxesProps {
  selectedTechniques: OptimizationTechnique[];
  onChange: (techniques: OptimizationTechnique[]) => void;
  disabled?: boolean;
}

const OPTIMIZATION_OPTIONS: Array<{
  id: OptimizationTechnique;
  label: string;
  description: string;
  impact: 'High' | 'Medium' | 'Low';
}> = [
  {
    id: 'vllm',
    label: 'vLLM',
    description: 'High-throughput serving with PagedAttention',
    impact: 'High'
  },
  {
    id: 'quantization',
    label: 'Quantization',
    description: 'Reduce model precision (INT8/INT4) for memory savings',
    impact: 'High'
  },
  {
    id: 'flash-attention',
    label: 'Flash Attention',
    description: 'Memory-efficient attention computation',
    impact: 'Medium'
  },
  {
    id: 'tensor-parallel',
    label: 'Tensor Parallelism',
    description: 'Split model across multiple GPUs',
    impact: 'High'
  },
  {
    id: 'onnx-runtime',
    label: 'ONNX Runtime',
    description: 'Optimized inference runtime',
    impact: 'Medium'
  },
  {
    id: 'deepspeed',
    label: 'DeepSpeed',
    description: 'Microsoft\'s optimization library',
    impact: 'Medium'
  }
];

export function OptimizationCheckboxes({
  selectedTechniques,
  onChange,
  disabled = false
}: OptimizationCheckboxesProps) {
  const handleTechniqueToggle = (technique: OptimizationTechnique) => {
    const isSelected = selectedTechniques.includes(technique);
    
    if (isSelected) {
      onChange(selectedTechniques.filter(t => t !== technique));
    } else {
      onChange([...selectedTechniques, technique]);
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'High': return 'text-green-600 bg-green-100 dark:text-green-400 dark:bg-green-900/30';
      case 'Medium': return 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30';
      case 'Low': return 'text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30';
      default: return 'text-muted-foreground bg-muted';
    }
  };

  return (
    <fieldset className="space-y-4">
      <legend className="sr-only">Optimization Techniques Selection</legend>
      <div>
        <h3 className="text-lg font-medium text-foreground mb-2">Optimization Techniques</h3>
        <p className="text-sm text-muted-foreground">
          Select optimization techniques you want to use. These will influence GPU recommendations.
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3" role="group" aria-labelledby="optimization-heading">
        {OPTIMIZATION_OPTIONS.map((option) => {
          const isSelected = selectedTechniques.includes(option.id);
          
          return (
            <label
              key={option.id}
              className={`
                relative flex items-start p-2 md:p-3 border rounded-lg cursor-pointer
                transition-colors hover:bg-secondary/50 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2
                ${isSelected ? 'border-ring bg-secondary/30' : 'border-border'}
                ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
              `}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => handleTechniqueToggle(option.id)}
                disabled={disabled}
                className="mt-1 h-5 w-5 text-primary border-border rounded focus:ring-ring focus:ring-2 touch-manipulation"
                aria-describedby={`${option.id}-description`}
                aria-labelledby={`${option.id}-label`}
              />
              
              <div className="ml-3 flex-1">
                <div className="flex items-center gap-2">
                  <span id={`${option.id}-label`} className="font-medium text-foreground">{option.label}</span>
                  <span 
                    className={`px-2 py-0.5 text-xs rounded-full ${getImpactColor(option.impact)}`}
                    aria-label={`Performance impact: ${option.impact}`}
                  >
                    {option.impact}
                  </span>
                </div>
                <p id={`${option.id}-description`} className="text-sm text-muted-foreground mt-1">
                  {option.description}
                </p>
              </div>
            </label>
          );
        })}
      </div>
      
      {selectedTechniques.length > 0 && (
        <div className="bg-muted/50 rounded-lg p-3" role="status" aria-live="polite">
          <p className="text-sm text-muted-foreground">
            <strong>Selected:</strong> {selectedTechniques.length} optimization technique{selectedTechniques.length !== 1 ? 's' : ''}
          </p>
        </div>
      )}
    </fieldset>
  );
}