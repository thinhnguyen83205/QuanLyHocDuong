import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "./ui/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type ConflictingMotionHandlers =
  | "onAnimationStart"
  | "onAnimationEnd"
  | "onAnimationIteration"
  | "onDrag"
  | "onDragStart"
  | "onDragEnd";

export interface MotionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | ConflictingMotionHandlers>,
    Pick<HTMLMotionProps<"button">, "whileHover" | "whileTap"> {
  variant?: Variant;
  children: ReactNode;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-sm hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2",
  secondary:
    "border border-gray-200 bg-white text-gray-800 hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-2",
  ghost: "text-gray-700 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-primary/20",
  danger: "text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-200",
};

export const MotionButton = forwardRef<HTMLButtonElement, MotionButtonProps>(
  ({ className, variant = "primary", children, whileHover, whileTap, type = "button", disabled, ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled}
        whileHover={disabled ? undefined : (whileHover ?? { scale: 1.02 })}
        whileTap={disabled ? undefined : (whileTap ?? { scale: 0.98 })}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium outline-none transition-colors disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          className
        )}
        {...props}
      >
        {children}
      </motion.button>
    );
  }
);

MotionButton.displayName = "MotionButton";
