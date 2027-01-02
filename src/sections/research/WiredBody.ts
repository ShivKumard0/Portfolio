/*
 * The picture of the body. It is asked for together with the code of the piece (Research.tsx), and the piece is built
 * only when both are here, so the man and his machines stand there from the same frame.
 */
export const MUSCLES = "/research/muscles.webp";

/** Longer than this nothing waits for it, ms: then the machines come first and the body joins them. */
const PATIENCE = 5000;

/** Kept, so that the browser keeps it decoded until the piece shows it. */
let picture: HTMLImageElement | undefined;
let ready: Promise<void>;
let here = false;

/** It can be painted at once. */
export const bodyHere = () => here;

/** Done when the body can be painted, or when it is no use to wait for it. */
export function fetchBody() {
  if (!picture) {
    picture = new Image();
    picture.src = MUSCLES;
    ready = picture.decode().then(
      () => void (here = true),
      // The picture on the page tries by itself once more.
      () => void (picture = undefined)
    );
  }
  return Promise.race([ready, new Promise<void>((done) => setTimeout(done, PATIENCE))]);
}
