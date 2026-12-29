// Line icons used across direction 07 (stroke = currentColor).
type P = { size?: number; filled?: boolean };
const s = (size = 18) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true });
export const Back = ({ size }: P) => <svg {...s(size)}><path d="M15 5l-7 7 7 7" /></svg>;
export const Chevron = ({ size }: P) => <svg {...s(size)}><path d="M9 5l7 7-7 7" /></svg>;
export const Close = ({ size }: P) => <svg {...s(size)}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const Bookmark = ({ size, filled }: P) => <svg {...s(size)} fill={filled ? 'currentColor' : 'none'}><path d="M6 3h12v18l-6-4.5L6 21z" /></svg>;
export const Search = ({ size, filled }: P) => <svg {...s(size)} strokeWidth={filled ? 2.6 : 1.8}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
// bottom nav (FIXES 13.1): filled = the active tab
export const Home = ({ size, filled }: P) => <svg {...s(size)} fill={filled ? 'currentColor' : 'none'}><path d="M4 10.5L12 4l8 6.5V20h-5.5v-5.5h-5V20H4z" /></svg>;
export const User = ({ size, filled }: P) => <svg {...s(size)} fill={filled ? 'currentColor' : 'none'}><circle cx="12" cy="8" r="4" /><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6z" /></svg>;
export const Send = ({ size }: P) => <svg {...s(size)}><path d="M4 12l16-8-6 16-2.5-6.5z" /></svg>;
export const Bag = ({ size }: P) => <svg {...s(size)}><path d="M5 8h14l-1 12H6z" /><path d="M9 8a3 3 0 016 0" /></svg>;
export const Chat = ({ size, filled }: P) => <svg {...s(size)} fill={filled ? 'currentColor' : 'none'}><path d="M4 5h16v11H9l-5 4z" /></svg>;
export const Trash = ({ size }: P) => <svg {...s(size)}><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></svg>;
export const Camera = ({ size }: P) => <svg {...s(size)}><path d="M4 8h4l2-3h4l2 3h4v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
export const Clock = ({ size }: P) => <svg {...s(size)}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></svg>;
export const Lock = ({ size }: P) => <svg {...s(size)}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;
export const Plus = ({ size }: P) => <svg {...s(size)}><path d="M12 5v14M5 12h14" /></svg>;
export const Minus = ({ size }: P) => <svg {...s(size)}><path d="M5 12h14" /></svg>;
export const Check = ({ size }: P) => <svg {...s(size)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const ArrowDown = ({ size }: P) => <svg {...s(size)}><path d="M12 5v14M6 13l6 6 6-6" /></svg>;
export const ArrowUp = ({ size }: P) => <svg {...s(size)}><path d="M12 19V5M6 11l6-6 6 6" /></svg>;
export const Play = ({ size }: P) => <svg {...s(size)} fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z" /></svg>;
// sound (FIXES 13.6): speaker with a small × when muted, with waves when on
export const SoundOff = ({ size }: P) => <svg {...s(size)}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></svg>;
export const SoundOn = ({ size }: P) => <svg {...s(size)}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9a4.5 4.5 0 010 6M18.5 6.5a8 8 0 010 11" /></svg>;
export const Pause = ({ size }: P) => <svg {...s(size)} fill="currentColor" stroke="none"><rect x="6.5" y="5" width="4" height="14" rx="1" /><rect x="13.5" y="5" width="4" height="14" rx="1" /></svg>;
export const Star = ({ size, filled }: P) => <svg {...s(size)} fill={filled ? 'currentColor' : 'none'}><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" /></svg>;
export const ChevronDown = ({ size }: P) => <svg {...s(size)}><path d="M6 9l6 6 6-6" /></svg>;
// Studio v2 rows (2026-12-08)
export const Video = ({ size }: P) => <svg {...s(size)}><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></svg>;
export const Gift = ({ size }: P) => <svg {...s(size)}><rect x="4" y="9" width="16" height="11" rx="1" /><path d="M3 9h18M12 9v11M12 9c-2-4-6-4-6-1.5S10 9 12 9zM12 9c2-4 6-4 6-1.5S14 9 12 9z" /></svg>;
export const Card = ({ size }: P) => <svg {...s(size)}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></svg>;
export const Eye = ({ size }: P) => <svg {...s(size)}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></svg>;
// Studio v2 (2026-12-29): orders box, edit pencil, in-progress sparkle, journal page
export const Box = ({ size, filled }: P) => <svg {...s(size)} fill={filled ? 'currentColor' : 'none'}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></svg>;
export const Pencil = ({ size }: P) => <svg {...s(size)}><path d="M4 20l1-4L16 5l3 3L8 19z" /><path d="M14 7l3 3" /></svg>;
export const Sparkle = ({ size }: P) => <svg {...s(size)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" /></svg>;
export const Doc = ({ size }: P) => <svg {...s(size)}><path d="M6 3h9l3 3v15H6z" /><path d="M9 10h6M9 14h6M9 18h4" /></svg>;
