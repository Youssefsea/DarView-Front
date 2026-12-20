export default function Template({ children }: { children: React.ReactNode }) {
  return <><div className="pt-wipe" aria-hidden /><div className="pt-page">{children}</div></>;
}
