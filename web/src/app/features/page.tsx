import Link from "next/link";
import Page from "@/components/Page";
import { NETWORK_NAME } from "@/lib/config";
import { FEATURE_GROUPS } from "@/lib/features";

export const metadata = { title: "Everything Totient does · Totient" };

export default function FeaturesPage() {
  return (
    <Page
      eyebrow={`Live on ${NETWORK_NAME}`}
      title="Everything Totient does"
      intro={<>Each feature links to the place where you can see it working.</>}
    >
      {FEATURE_GROUPS.map((g) => (
        <section key={g.title} className="fgroup">
          <h2>{g.title}</h2>
          <ul>
            {g.items.map((f) => (
              <li key={f.title}>
                <h3>{f.title}</h3>
                <p>{f.what}</p>
                {f.external || f.hard ? (
                  <a href={f.href} {...(f.external ? { target: "_blank", rel: "noreferrer" } : {})}>
                    {f.label}
                  </a>
                ) : (
                  <Link href={f.href}>{f.label}</Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}
