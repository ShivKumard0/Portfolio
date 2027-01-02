import { useEffect } from "react";
import { mount } from "./index";

/** The cloth and the lint behind every section. Draws nothing of its own into the page's structure. */
export function Ground() {
  useEffect(mount, []);
  return null;
}
