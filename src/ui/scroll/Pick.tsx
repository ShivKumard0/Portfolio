import { ButtonHTMLAttributes } from "react";
import { cn } from "../../utils/cn";

/**
 * A cloth label you can press. One of a set is always pressed: that one is dyed indigo and stitched down.
 * The label is drawn a little smaller than the button, so the touch target stays 44px.
 */
export function Pick({
  pressed,
  children,
  className,
  labelClass,
  ...rest
}: { pressed: boolean; labelClass?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn("group flex h-11 items-center rounded-[3px] font-semibold leading-none", className)}
      {...rest}
    >
      <span
        className={cn(
          "relative flex h-[38px] w-full items-center justify-center whitespace-nowrap rounded-[3px] px-3.5 pt-0.5 transition-colors duration-150",
          pressed
            ? "bg-ink text-white after:absolute after:inset-[3px] after:border after:border-dashed after:border-white/50 after:content-['']"
            : "bg-surface-raised shadow-[inset_0_0_0_1.5px_rgb(27_33_96/0.55)] group-hover:shadow-[inset_0_0_0_2.5px_rgb(27_33_96)]",
          labelClass
        )}
      >
        {children}
      </span>
    </button>
  );
}
