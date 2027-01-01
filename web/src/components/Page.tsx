import type { ReactNode } from "react";
import AppBar from "./AppBar";
import Footer from "./Footer";
import PageBanner from "./PageBanner";

type PageProps = {
  /** The small line above the title. */
  eyebrow: string;
  title: ReactNode;
  /** The sentence or two under the title. */
  intro: ReactNode;
  children: ReactNode;
};

/** The frame of every inner page: navbar, title over the ribbon, footer. */
export default function Page({ eyebrow, title, intro, children }: PageProps) {
  return (
    <PageFrame>
      <PageBanner eyebrow={eyebrow} title={title}>
        {intro}
      </PageBanner>
      {children}
    </PageFrame>
  );
}

/** The same frame for a page that draws its own title. */
export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="stage">
      <AppBar />
      <main className="wrap" style={{ paddingTop: 56, paddingBottom: 24 }}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
