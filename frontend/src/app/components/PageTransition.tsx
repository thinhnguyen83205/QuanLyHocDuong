import { AnimatePresence, motion } from "framer-motion";
import { Outlet, useLocation } from "react-router";

export function PageTransition() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
        className="flex flex-col gap-6"
      >
        <Outlet />
      </motion.div>
    </AnimatePresence>
  );
}
