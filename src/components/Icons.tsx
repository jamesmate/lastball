type P = { size?: number };
const svg = (size: number, children: React.ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const IconPin = ({ size = 14 }: P) => svg(size, <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>);
export const IconTarget = ({ size = 22 }: P) => svg(size, <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2" /></>);
export const IconArrow = ({ size = 22 }: P) => svg(size, <path d="M3 12h18M14 5l7 7-7 7" />);
export const IconBookmark = ({ size = 22 }: P) => svg(size, <path d="M6 3h12v18l-6-4-6 4z" />);
export const IconBack = ({ size = 20 }: P) => svg(size, <path d="M15 5l-7 7 7 7" />);
export const IconClose = ({ size = 16 }: P) => svg(size, <path d="M6 6l12 12M18 6L6 18" />);
export const IconNav = ({ size = 18 }: P) => svg(size, <path d="M3 11l18-8-8 18-2-8z" />);
export const IconPlus = ({ size = 18 }: P) => svg(size, <path d="M12 5v14M5 12h14" />);
export const IconBriefcase = ({ size = 14 }: P) => svg(size, <><rect x="4" y="8" width="16" height="12" rx="2" /><path d="M9 8V5h6v3" /></>);
export const IconHome = ({ size = 14 }: P) => svg(size, <path d="M4 11l8-7 8 7v9H4z" />);
export const IconTrash = ({ size = 16 }: P) => svg(size, <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />);
