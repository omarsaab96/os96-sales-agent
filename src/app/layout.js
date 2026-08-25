import "./globals.css";
import "./analysis.css";
const links = [["/","Dashboard"],["/campaigns","Campaigns"],["/prospects","Prospects"],["/calibration","Calibration"],["/follow-ups","Follow-ups"],["/jobs","Jobs"],["/settings","Settings"]];
export const metadata = { title: "OS96 Sales Agent", description: "Evidence-backed sales opportunity intelligence" };
export default function RootLayout({ children }) { return <html lang="en"><body><nav><h1>OS96 Sales Agent</h1>{links.map(([href,label]) => <a key={href} href={href}>{label}</a>)}</nav><main className="shell">{children}</main></body></html>; }
