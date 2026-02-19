import * as React from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchInputProps extends Omit<React.ComponentProps<typeof Input>, "onClear"> {
  onClear?: () => void;
}

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onChange, onClear, ...props }, ref) => {
    const hasValue = typeof value === "string" && value.length > 0;
    const showClear = hasValue;

    return (
      <div className="relative w-full min-w-0 overflow-hidden">
        <Input
          ref={ref}
          value={value}
          onChange={onChange}
          className={cn(showClear && "pr-9", className)}
          {...props}
        />
        {showClear && (
          <button
            type="button"
            onClick={() => {
              if (onChange) {
                onChange({ target: { value: "" } } as React.ChangeEvent<HTMLInputElement>);
              }
              onClear?.();
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }
);
SearchInput.displayName = "SearchInput";

export { SearchInput };
