export const BACK = new URL("./shiv-back.webp", import.meta.url).href;

/**
 * Shiv from behind, a cut-out from the HackNight '25 photo, standing on the bottom edge of Events and
 * watching the pictures. Its frame matches /shiv-cutout.webp, so the two can change places.
 */
export function Standing() {
  return (
    <div className="ev-standing">
      <img src={BACK} alt="" width={890} height={808} loading="lazy" draggable={false} className="block h-auto w-full" />
    </div>
  );
}
