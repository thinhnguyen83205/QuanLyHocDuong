import { type ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "./ui/utils";

export interface CardProps {
  children: ReactNode;
  className?: string;
  /** Subtle lift + shadow on hover */
  hover?: boolean;
  padding?: boolean;
}

export function Card({ children, className, hover = true, padding = true }: CardProps) {
  return (
    <motion.div
      className={cn(
        "rounded-xl border border-gray-100 bg-white shadow-md",
        padding && "p-6",
        className
      )}
      initial={false}
      whileHover={
        hover
          ? {
              y: -2,
              boxShadow: "0 20px 40px -16px rgba(15, 23, 42, 0.12)",
            }
          : undefined
      }
      transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {children}
    </motion.div>
  );
}
