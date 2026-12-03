import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-xl border border-hairline bg-white px-3.5 text-[17px] transition-[border-color,box-shadow] outline-none file:mr-3 file:inline-flex file:h-8 file:rounded-full file:border-0 file:bg-secondary file:px-3 file:text-sm file:font-medium file:text-ink placeholder:text-ink-2/70 focus-visible:border-action focus-visible:ring-4 focus-visible:ring-action/20 disabled:cursor-not-allowed disabled:bg-band disabled:text-ink-2 aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-destructive/15",
        className
      )}
      {...props}
    />
  )
}

export { Input }
