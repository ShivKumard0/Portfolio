import { createContext, useCallback, useContext, useRef, useState, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

const ToastCtx = createContext<(msg: string) => void>(() => {});

export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2400);
  }, []);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {/* Always mounted: screen readers only announce changes inside a live region they already know. */}
      <div role="status">
        <AnimatePresence>
          {msg && (
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96, x: "-50%" }}
              animate={{ opacity: 1, y: 0, scale: 1, x: "-50%" }}
              exit={{ opacity: 0, y: 8, scale: 0.98, x: "-50%" }}
              transition={{ duration: 0.25 }}
              className="fixed bottom-6 left-1/2 z-[85] rounded-[3px] bg-white px-6 py-3 font-semibold text-[#1b2160] shadow-xl"
            >
              {msg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
