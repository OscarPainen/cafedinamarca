import * as React from "react"
import { cva } from "class-variance-authority"

import { cn } from "@/utils"

const badgeVariants = cva(
    "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
    {
        variants: {
            variant: {
                default:
                    "border-transparent bg-[var(--coffee-accent)] text-[var(--coffee-dark)] shadow hover:bg-[var(--coffee-accent)]/80",
                secondary:
                    "border-transparent bg-[var(--coffee-medium)] text-[var(--coffee-cream)] hover:bg-[var(--coffee-medium)]/80",
                destructive:
                    "border-transparent bg-red-500 text-white shadow hover:bg-red-500/80",
                outline: "text-[var(--coffee-accent)] border-[var(--coffee-medium)]",
            },
        },
        defaultVariants: {
            variant: "default",
        },
    }
)

function Badge({ className, variant, ...props }) {
    return (
        <div className={cn(badgeVariants({ variant }), className)} {...props} />
    )
}

export { Badge, badgeVariants }
