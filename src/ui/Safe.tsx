import { Component, ReactNode } from "react";
import { STOPS } from "./scroll/page";

interface Props {
  children: ReactNode;
  /** What stands there instead when something inside breaks. */
  instead?: ReactNode;
}

/** A fault stays where it happened. Without this, one broken piece would take the whole page with it. */
export class Safe extends Component<Props, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(error: unknown) {
    console.error(error);
  }
  render() {
    return this.state.broken ? this.props.instead ?? null : this.props.children;
  }
}

const GROUNDS: Record<string, string> = { "#f1f3fa": "on-cotton ", "#5c1230": "on-lac " };

/** A whole section. If it breaks, its name and its ground stay, and every link to it still lands. */
export function SafeSection({ id, name, children }: { id?: string; name?: string; children: ReactNode }) {
  const stop = STOPS.find((s) => s.id === id);
  return (
    <Safe
      instead={
        <section id={id} className={`${stop ? GROUNDS[stop.ground] ?? "" : "on-cotton "}ground py-20`}>
          <div className="wrap">
            <h2 className="h2">{name ?? stop?.name}</h2>
            <p className="mt-4">This part didn't load. Reload the page to see it.</p>
          </div>
        </section>
      }
    >
      {children}
    </Safe>
  );
}
