import { useRef } from "react";
import { useToast } from "../ui/Toast";
import { useCanvas } from "../ui/Cloth";
import { Dye, fit, weave } from "../ui/weave";
import { copyText } from "../utils/copy";
import { profile } from "../data/content";

const RINGS: [Dye, number][] = [
  ["lac", 0.13], ["cotton", 0.03], ["deep", 0.03],
  ["sky", 0.13], ["cotton", 0.03], ["deep", 0.03],
  ["leaf", 0.13], ["cotton", 0.03], ["deep", 0.03],
  ["madder", 0.13], ["cotton", 0.03], ["deep", 0.06],
];

export function Contact() {
  const toast = useToast();
  const portrait = useRef<HTMLImageElement>(null);

  // One medallion in all four dyes, centred behind the portrait.
  const cloth = useCanvas((canvas) => {
    const { ctx, width, height } = fit(canvas);
    if (!ctx || !portrait.current) return;
    const c = canvas.getBoundingClientRect();
    const p = portrait.current.getBoundingClientRect();
    const cx = p.left - c.left + p.width * 0.485;
    const cy = p.top - c.top + p.height * 0.42;
    const a = p.width * 0.47;
    weave(ctx, { x: 0, y: 0, w: width, h: height }, 4, (u, v) => {
      let s = Math.abs(u * 4 - cx) / a + Math.abs(v * 4 - cy) / (a * 1.16) - 0.5;
      if (s < 0) return "indigo";
      for (const [dye, w] of RINGS) {
        if (s < w) return dye;
        s -= w;
      }
      return "indigo";
    }, undefined, 23, 0.7);
  });

  const copyEmail = async () => {
    const ok = await copyText(profile.email);
    toast(ok ? "Email copied" : profile.email);
  };

  return (
    <footer id="contact" className="ground relative overflow-hidden">
      <canvas ref={cloth} aria-hidden className="absolute inset-0 h-full w-full" />
      <div className="wrap relative grid grid-cols-1 items-end gap-x-10 pt-12 lg:min-h-[700px] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:pt-16">
        <div className="on-cotton relative self-center bg-white p-8 text-ink shadow-[0_18px_40px_-14px_rgb(6_8_40/0.8)] md:p-14 lg:mb-16">
          <span aria-hidden className="pointer-events-none absolute inset-2 border-[1.5px] border-dashed border-ink/50" />
          <h2 className="h2">Have a mess? Send it over.</h2>
          <p className="mt-5 max-w-[28rem] text-ink-dim">
            If you're hiring for a product role, write to me. I'll
            come with questions about your product.
          </p>
          <div className="relative mt-8 flex flex-wrap gap-3">
            <a href={`mailto:${profile.email}`} className="sewn !px-5 md:!px-7">
              {profile.email}
            </a>
            <button onClick={copyEmail} className="sewn sewn-plain">
              Copy email
            </button>
          </div>
          <ul className="relative mt-7 flex flex-wrap gap-x-7 gap-y-3">
            <li><a className="link" href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><a className="link" href={profile.github} target="_blank" rel="noreferrer">GitHub</a></li>
            <li><a className="link" href={profile.resumeUrl} target="_blank" rel="noreferrer">Resume</a></li>
            <li><a className="link" href={`tel:${profile.phone.replace(/\s/g, "")}`}>{profile.phone}</a></li>
          </ul>
        </div>
        <img
          ref={portrait}
          src="/shiv-cutout.webp"
          alt="Shiv Kumar"
          width={890}
          height={808}
          loading="lazy"
          className="mt-10 block h-auto w-full max-w-[620px] justify-self-center"
        />
      </div>
      <p className="relative bg-[#12164a] px-5 py-4 text-center text-base text-ink-dim">
        {profile.name}, {new Date().getFullYear()}.<span className="hidden lg:inline"> Press Ctrl+K to jump around.</span>
      </p>
    </footer>
  );
}
