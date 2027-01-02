import { useEffect } from "react";
import { mount } from "./index";

/** The red thread that runs down the whole page. It draws into the sections from outside; see index.ts. */
export function Thread() {
  useEffect(mount, []);
  return null;
}
