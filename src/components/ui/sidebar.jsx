import React, { createContext, useContext, useState } from "react";
import { cn } from "@/utils";
import { AlignJustify } from "lucide-react";

// Sidebar Context
const SidebarContext = createContext({
    open: true,
    setOpen: () => { },
});

export function SidebarProvider({ children }) {
    const [open, setOpen] = useState(true);

    return (
        <SidebarContext.Provider value={{ open, setOpen }}>
            {children}
        </SidebarContext.Provider>
    );
}

// Sidebar Root Component
export function Sidebar({ className, children, ...props }) {
    return (
        <aside
            className={cn(
                "flex flex-col h-screen transition-all duration-300 ease-in-out bg-white",
                className
            )}
            {...props}
        >
            {children}
        </aside>
    );
}

// Sidebar Sections
export function SidebarHeader({ className, children, ...props }) {
    return (
        <div className={cn("flex flex-col", className)} {...props}>
            {children}
        </div>
    );
}

export function SidebarContent({ className, children, ...props }) {
    return (
        <div className={cn("flex-1 overflow-y-auto", className)} {...props}>
            {children}
        </div>
    );
}

export function SidebarFooter({ className, children, ...props }) {
    return (
        <div className={cn("flex flex-col mt-auto", className)} {...props}>
            {children}
        </div>
    );
}

// Sidebar Groups & Menus
export function SidebarGroup({ className, children, ...props }) {
    return (
        <div className={cn("flex flex-col gap-2", className)} {...props}>
            {children}
        </div>
    );
}

export function SidebarGroupLabel({ className, children, ...props }) {
    return (
        <div className={cn("text-sm font-medium", className)} {...props}>
            {children}
        </div>
    );
}

export function SidebarGroupContent({ className, children, ...props }) {
    return (
        <div className={cn("flex flex-col", className)} {...props}>
            {children}
        </div>
    );
}

export function SidebarMenu({ className, children, ...props }) {
    return (
        <ul className={cn("flex flex-col gap-1", className)} {...props}>
            {children}
        </ul>
    );
}

export function SidebarMenuItem({ className, children, ...props }) {
    return (
        <li className={cn("", className)} {...props}>
            {children}
        </li>
    );
}

export function SidebarMenuButton({ asChild, className, children, ...props }) {
    const Comp = asChild ? React.Slot : "button"; // Note: requires @radix-ui/react-slot if strict, else just render children/cloneElement
    // Simple implementation for now assuming asChild is used with Link
    if (asChild && React.isValidElement(children)) {
        return React.cloneElement(children, {
            className: cn(
                "flex items-center w-full p-2 text-sm font-medium rounded-md hover:bg-slate-100",
                className,
                children.props.className
            ),
            ...props
        });
    }

    return (
        <button
            className={cn(
                "flex items-center w-full p-2 text-sm font-medium rounded-md hover:bg-slate-100",
                className
            )}
            {...props}
        >
            {children}
        </button>
    );
}

export function SidebarTrigger({ className, ...props }) {
    // In a real implementation this would toggle the context
    // For now it renders a button that could be hooked up
    return (
        <button className={cn("p-2", className)} {...props}>
            <AlignJustify className="w-5 h-5" />
        </button>
    );
}
