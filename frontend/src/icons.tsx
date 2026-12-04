import type { ReactElement } from "react";

// Small line icons; they inherit the text colour.
const base = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function CameraIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

export function ReceiptIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </svg>
  );
}

export function ReportIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M5 20V10M12 20V4M19 20v-7" />
    </svg>
  );
}

export function GearIcon(): ReactElement {
  return (
    <svg {...base}>
      <circle cx="12" cy="12" r="3" />
      <path d="M10 2h4l.6 2.5 2 .8 2.2-1.3 2.8 2.8-1.3 2.2.8 2L23 11v4l-2.5.6-.8 2 1.3 2.2-2.8 2.8-2.2-1.3-2 .8L14 24h-4l-.6-2.5-2-.8-2.2 1.3-2.8-2.8 1.3-2.2-.8-2L1 15v-4l2.5-.6.8-2L3 6.2l2.8-2.8L8 4.7l2-.8z" transform="translate(0 -1)" />
    </svg>
  );
}

export function CloseIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function CalendarIcon(): ReactElement {
  return (
    <svg {...base}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </svg>
  );
}

export function ChevronRightIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function ChevronLeftIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function DesktopIcon(): ReactElement {
  return (
    <svg {...base}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M9 20h6M12 16v4" />
    </svg>
  );
}

export function UserIcon(): ReactElement {
  return (
    <svg {...base}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  );
}

export function HomeIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M3 11 12 3l9 8M5 10v10h14V10" />
    </svg>
  );
}

export function ListIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export function CheckListIcon(): ReactElement {
  return (
    <svg {...base}>
      <path d="M4 6l2 2 3-3M4 14l2 2 3-3M12 7h8M12 15h8" />
    </svg>
  );
}
