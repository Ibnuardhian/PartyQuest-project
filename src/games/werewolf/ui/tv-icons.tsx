/** Small inline icons for the TV screen (they follow the text colour). */
const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false } as const;

export function SunIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
}

export function MoonIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>;
}

export function TrophyIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></svg>;
}

export function MegaphoneIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></svg>;
}

export function VolumeIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>;
}

export function VolumeOffIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" /></svg>;
}

export function CrosshairIcon({ className }: { className?: string }) {
  return <svg className={className} {...svg}><circle cx="12" cy="12" r="8" /><path d="M12 2v5M12 17v5M2 12h5M17 12h5" /></svg>;
}
