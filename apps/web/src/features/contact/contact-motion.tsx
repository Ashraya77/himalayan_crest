'use client';

import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: 'easeOut' as const },
  },
};

export function MotionGroup({
  children,
  className,
  trigger = 'load',
  stagger = 0.12,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  trigger?: 'load' | 'view';
  stagger?: number;
  delay?: number;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reducedMotion ? false : 'hidden'}
      animate={trigger === 'load' ? 'visible' : undefined}
      whileInView={trigger === 'view' ? 'visible' : undefined}
      viewport={trigger === 'view' ? { once: true, amount: 0.18 } : undefined}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: reducedMotion ? 0 : delay,
            staggerChildren: reducedMotion ? 0 : stagger,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function MotionItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  );
}

export function SlowZoom({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      className="absolute inset-0"
      initial={reducedMotion ? false : { scale: 1.07 }}
      animate={{ scale: 1 }}
      transition={{ duration: reducedMotion ? 0 : 18, ease: 'linear' }}
    >
      {children}
    </motion.div>
  );
}
