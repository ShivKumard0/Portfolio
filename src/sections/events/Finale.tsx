import "./events.css";
import { Contact } from "../Contact";
import { Gallery, GalleryPhoto } from "../Gallery";
import { Standing } from "./Standing";

/** Events and Contact as one scene, so that he can stand across both. */
export function Finale({ photos }: { photos: GalleryPhoto[] }) {
  return (
    <div className="finale">
      <Gallery photos={photos} />
      <Contact />
      {photos.length > 0 && <Standing />}
    </div>
  );
}
