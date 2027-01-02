import { useEffect } from "react";
import { startSettle } from "./stage";

/** On a touch screen, a piece that stops nearly in place slides the rest of the way. Draws nothing. */
export function Settle() {
  useEffect(startSettle, []);
  return null;
}
