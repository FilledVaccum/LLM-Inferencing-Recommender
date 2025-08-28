import { NumericInput } from './NumericInput';

interface PerformanceInputsProps {
  latencyMs: number;
  throughputTps: number;
  onLatencyChange: (value: number) => void;
  onThroughputChange: (value: number) => void;
  errors?: {
    latency?: string;
    throughput?: string;
  };
  disabled?: boolean;
}

export function PerformanceInputs({
  latencyMs,
  throughputTps,
  onLatencyChange,
  onThroughputChange,
  errors,
  disabled = false
}: PerformanceInputsProps) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium text-foreground">Performance Requirements</h3>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
        <NumericInput
          label="Maximum Latency"
          value={latencyMs}
          onChange={onLatencyChange}
          min={1}
          max={10000}
          step={1}
          placeholder="100"
          error={errors?.latency}
          helpText="Maximum acceptable response time in milliseconds"
          required
          disabled={disabled}
        />
        
        <NumericInput
          label="Target Throughput"
          value={throughputTps}
          onChange={onThroughputChange}
          min={1}
          max={1000}
          step={1}
          placeholder="50"
          error={errors?.throughput}
          helpText="Desired tokens per second output rate"
          required
          disabled={disabled}
        />
      </div>
      
      <div className="bg-muted/50 rounded-lg p-3">
        <p className="text-sm text-muted-foreground">
          <strong>Tip:</strong> Lower latency requirements may increase costs, while higher throughput 
          targets may require more powerful GPUs. Balance these based on your use case priorities.
        </p>
      </div>
    </div>
  );
}