import * as React from "react"
import { cva } from "class-variance-authority"

import { cn } from "@/utils"

const badgeVariants = cva(
    "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
    {
        variants: {
            variant: {
                default:
                    "border-transparent bg-[var(--coffee-dark)] text-[var(--cream)] shadow hover:bg-[var(--coffee-dark)]/80",
                secondary:
                    "border-transparent bg-[var(--gold)] text-black hover:bg-[var(--gold)]/80",
                destructive:
                    "border-transparent bg-red-500 text-white shadow hover:bg-red-500/80",
                outline: "text-foreground",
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
