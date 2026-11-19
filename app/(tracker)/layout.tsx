import { StorageBanner, UndoToast } from "@/components/Notices";
import { ProgressProvider } from "@/components/ProgressProvider";
import { getManifest, getRegistry } from "@/lib/content";

/**
 * The progress machinery lives here rather than in the root layout, so /share
 * genuinely cannot touch a visitor's own saved progress — not even the probe
 * write that detects whether storage works. It also keeps the share-link
 * registry off the /share bundle.
 *
 * A route group adds nothing to the URL: these are still /, /missions and so on.
 */
export default function TrackerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const manifest = getManifest();

  return (
    <ProgressProvider
      contentVersion={manifest.contentVersion}
      registry={[...getRegistry()]}
    >
      <StorageBanner />
      {children}
      <UndoToast />
    </ProgressProvider>
  );
}
