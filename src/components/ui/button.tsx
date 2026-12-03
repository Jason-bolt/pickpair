import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

// Apple-style pills: filled blue primary, soft grey secondary, plain-text link actions.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-transparent font-normal whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-150 outline-none select-none focus-visible:ring-4 focus-visible:ring-action/30 active:not-aria-[haspopup]:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-action text-white hover:bg-[var(--action-hover)]",
        outline: "bg-secondary text-ink hover:bg-[#dedee3]",
        secondary: "bg-secondary text-ink hover:bg-[#dedee3]",
        ghost: "text-link hover:bg-band",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/15 focus-visible:ring-destructive/25",
        link: "text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 text-[15px]",
        xs: "h-7 px-3 text-[13px]",
        sm: "h-8 px-3.5 text-sm",
        lg: "h-12 px-7 text-[17px]",
        icon: "size-10",
        "icon-xs": "size-6 text-sm",
        "icon-sm": "size-8",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
