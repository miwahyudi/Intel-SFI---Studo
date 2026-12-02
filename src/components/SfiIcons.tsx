import React from 'react';
import type { IconKey, SubjectArea, TopicName } from '../types/sfi';

export function IntelWordmark({
  className = 'h-5',
  color = '#0068B5',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={`inline-flex items-baseline font-bold tracking-tight select-none ${className}`}
      style={{ color, fontSize: '18px', lineHeight: 1 }}
      aria-label="Intel"
    >
      intel
      <span
        className="inline-block ml-[1px]"
        style={{
          width: '4.5px',
          height: '4.5px',
          backgroundColor: '#00A3E0',
        }}
      />
    </span>
  );
}

export function SfiAgeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 22" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <circle cx="14" cy="6.5" r="3.2" />
      <path d="M8.5 18.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5" strokeLinecap="round" />
      <circle cx="5.8" cy="8.5" r="2.3" />
      <path d="M2 18.5c0-2.2 1.7-3.8 3.8-3.8 1 0 1.9.3 2.5.9" strokeLinecap="round" />
      <circle cx="22.2" cy="8.5" r="2.3" />
      <path d="M26 18.5c0-2.2-1.7-3.8-3.8-3.8-1 0-1.9.3-2.5.9" strokeLinecap="round" />
    </svg>
  );
}

export function SfiTopicIcon({
  iconKey,
  className = 'w-5 h-5',
}: {
  iconKey: IconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'ICON_CT':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
          <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="9" r="1.8" />
        </svg>
      );
    case 'ICON_DS':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
          <rect x="4" y="13" width="3.5" height="7" rx="0.5" />
          <rect x="10.25" y="9" width="3.5" height="11" rx="0.5" />
          <rect x="16.5" y="4" width="3.5" height="16" rx="0.5" />
        </svg>
      );
    case 'ICON_DT':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
          <path d="M12 3a6 6 0 0 0-3.5 10.8V17h7v-3.2A6 6 0 0 0 12 3z" strokeLinejoin="round" />
          <path d="M9.5 20h5M12 7v4M10 9h4" strokeLinecap="round" />
        </svg>
      );
    case 'ICON_AI':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
          <circle cx="12" cy="12" r="3" />
          <circle cx="5" cy="6" r="1.7" />
          <circle cx="19" cy="6" r="1.7" />
          <circle cx="5" cy="18" r="1.7" />
          <circle cx="19" cy="18" r="1.7" />
          <path d="M6.4 7.3 9.7 10M17.6 7.3 14.3 10M6.4 16.7 9.7 14M17.6 16.7 14.3 14" strokeLinecap="round" />
        </svg>
      );
    case 'ICON_CODE':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
          <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'ICON_SIM':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
          <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3z" strokeLinejoin="round" />
          <path d="M4 7.5 12 12l8-4.5M12 12v9" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function SfiSubjectIcon({
  subjectArea,
  className = 'w-6 h-6',
}: {
  subjectArea: SubjectArea;
  className?: string;
}) {
  if (subjectArea === 'Manusia') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="9.5" cy="10" r="1.4" />
        <circle cx="14.5" cy="10" r="1.4" />
        <path d="M7.5 16c1-1.8 2.6-2.7 4.5-2.7s3.5.9 4.5 2.7" strokeLinecap="round" />
      </svg>
    );
  }
  if (subjectArea === 'Seni Bahasa') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
        <path d="M5 17a4 4 0 0 1 0-8 5 5 0 0 1 9.6-1.5A4 4 0 1 1 18 17H5z" strokeLinejoin="round" />
        <path d="M9 12h6M9 14.5h4" strokeLinecap="round" />
      </svg>
    );
  }
  // STEM icon matching Intel SFI reference (screen with flask + +/-)
  return (
    <svg viewBox="0 0 28 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
      <rect x="2" y="2.5" width="24" height="17" rx="2" />
      <path d="M8.5 7.5v3l-2 4.5h5l-2-4.5v-3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.5 9.5h4M17.5 7.5v4M15.5 14.5h4" strokeLinecap="round" />
      <path d="M2 21.5h3.5" strokeWidth="2.5" />
    </svg>
  );
}

export function SfiStopwatchIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M9.5 3h5M12 3v3M12 13.5l3.2-3.2M17.5 6.5l1.5 1.5" strokeLinecap="round" />
      <circle cx="12" cy="13.5" r="1" fill="currentColor" />
    </svg>
  );
}

/**
 * High-resolution thematic SVG Cover Backdrop (used when no custom photo is uploaded)
 * Provides botanical / STEM / AI / Data visual richness with crisp vector print fidelity.
 */
export function SfiDefaultCoverArt({
  topicName,
  primaryHex,
}: {
  topicName: TopicName;
  primaryHex: string;
}) {
  const isBioOrCode =
    topicName === 'Pemikiran Komputasional' || topicName === 'Pemrograman dan Coding';
  const isData = topicName === 'Sains Data';
  const isAI = topicName === 'AI & Pembelajaran Mesin';

  return (
    <svg
      viewBox="0 0 1200 520"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sfiCoverBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isBioOrCode ? '#0B2B1C' : '#081C3A'} />
          <stop offset="55%" stopColor={isBioOrCode ? '#16452E' : primaryHex} />
          <stop offset="100%" stopColor={isBioOrCode ? '#0A2016' : '#0B2447'} />
        </linearGradient>
        <linearGradient id="leafLight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#65A34E" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#1B4332" stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id="glowSpot" cx="28%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1200" height="520" fill="url(#sfiCoverBg)" />
      <rect width="1200" height="520" fill="url(#glowSpot)" />

      {isBioOrCode ? (
        <g opacity="0.92">
          {/* Botanical architectural leaves echoing the Plant Food SFI cover */}
          <path d="M-40 420 C 90 220, 260 110, 490 90 C 370 290, 200 410, -40 420 Z" fill="url(#leafLight)" />
          <path d="M-40 420 C 140 280, 310 180, 490 90" stroke="#95D5B2" strokeWidth="3" fill="none" opacity="0.65" />
          <path d="M120 530 C 210 310, 390 180, 620 140 C 520 350, 340 470, 120 530 Z" fill="#1E5631" opacity="0.88" />
          <path d="M120 530 C 290 360, 450 250, 620 140" stroke="#A3E635" strokeWidth="2.5" fill="none" opacity="0.5" />
          <path d="M-60 190 C 90 80, 260 20, 440 -10 C 330 140, 160 220, -60 190 Z" fill="#2D6A4F" opacity="0.85" />
          <path d="M360 540 C 480 350, 680 240, 910 210 C 780 410, 580 510, 360 540 Z" fill="#1B4332" opacity="0.82" />
          <path d="M510 50 C 660 -20, 860 -20, 1080 50 C 900 170, 700 160, 510 50 Z" fill="#2D6A4F" opacity="0.6" />
          {/* Fine geometric vein lines */}
          {Array.from({ length: 7 }).map((_, i) => (
            <line
              key={i}
              x1={60 + i * 52}
              y1={360 - i * 32}
              x2={120 + i * 56}
              y2={280 - i * 30}
              stroke="#B7E4C7"
              strokeWidth="1.3"
              opacity="0.38"
            />
          ))}
        </g>
      ) : isData || isAI ? (
        <g opacity="0.55">
          {/* Precision scientific grid & neural / data nodes */}
          {Array.from({ length: 16 }).map((_, i) => (
            <line key={`v-${i}`} x1={i * 80} y1="0" x2={i * 80} y2="520" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.16" />
          ))}
          {Array.from({ length: 8 }).map((_, i) => (
            <line key={`h-${i}`} x1="0" y1={i * 75} x2="1200" y2={i * 75} stroke="#FFFFFF" strokeWidth="0.7" opacity="0.16" />
          ))}
          <polyline
            points="60,410 180,330 300,360 440,210 580,255 720,145 890,190 1090,95"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="3.5"
          />
          {[
            [60, 410],
            [180, 330],
            [300, 360],
            [440, 210],
            [580, 255],
            [720, 145],
            [890, 190],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="14" fill="#38BDF8" opacity="0.22" />
              <circle cx={cx} cy={cy} r="5.5" fill="#FFFFFF" />
            </g>
          ))}
        </g>
      ) : (
        <g opacity="0.45">
          {/* Architectural drafting curves for Design Thinking / Simulation */}
          <circle cx="240" cy="260" r="190" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="6 6" />
          <circle cx="240" cy="260" r="120" fill="none" stroke="#38BDF8" strokeWidth="2" />
          <rect x="420" y="90" width="260" height="260" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.5" />
          <path d="M0 440 Q 320 260, 640 380 T 1200 180" fill="none" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.65" />
        </g>
      )}
    </svg>
  );
}

/**
 * Signature Intel SFI Circuit-Head Line-Art SVG Icon
 * Used inside Section 3 Callout boxes (Pola Pikir / Mindset & Keahlian / Keterampilan).
 */
export function SfiCircuitHeadIcon({
  variant = 'Keterampilan',
  className = 'w-11 h-11',
}: {
  variant?: 'Keterampilan' | 'Mindset' | 'NONE';
  className?: string;
}) {
  const accent = variant === 'Mindset' ? '#004A86' : '#0068B5';
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke={accent}
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Human head profile outline */}
      <path d="M16.5 41v-4.2c-4.3-2.4-7-6.9-7-12.1 0-8.1 6.6-14.7 14.8-14.7 6.8 0 12.6 4.6 14.1 11.1l2.4 4.1c.5.9-.1 2-1.1 2h-1.8v3.6c0 2.3-1.9 4.2-4.2 4.2h-3.2V41" />
      {/* Internal circuit traces & nodes */}
      <circle cx="21" cy="18.5" r="2.1" />
      <circle cx="29" cy="17.5" r="1.8" />
      <circle cx="26.5" cy="25.5" r="2.1" />
      <circle cx="17.5" cy="26.5" r="1.7" />
      <path d="M23.1 18.5h4.1" />
      <path d="M21 20.6v3.2l3.4 1.7" />
      <path d="M29 19.3v3.5l-1 1.2" />
      <path d="M19.2 26.5h5.2" />
      <path d="M26.5 27.6v4.4h3" />
      {variant === 'Mindset' ? (
        <>
          {/* Spark rays above crown for Mindset */}
          <path d="M24 5.5v2.3M16.5 7.5l1.4 1.8M31.5 7.5l-1.4 1.8" stroke="#00A3E0" />
        </>
      ) : (
        <>
          {/* Precision node highlight for Skill */}
          <circle cx="26.5" cy="25.5" r="0.8" fill="#00A3E0" stroke="none" />
        </>
      )}
    </svg>
  );
}

/**
 * Line-art SVG icon displayed underneath the Focus title in Column 1 of the Section 5 Rubric table.
 * Adapts motif cleanly based on the skill focus keywords (computational thinking, coding, data, design, collaboration, communication).
 */
export function SfiRubricSkillIcon({
  skillFocus,
  className = 'w-10 h-10',
}: {
  skillFocus: string;
  className?: string;
}) {
  const lower = skillFocus.toLowerCase();

  if (lower.includes('kode') || lower.includes('program') || lower.includes('coding') || lower.includes('algoritm')) {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="#0068B5" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <rect x="4" y="6" width="32" height="24" rx="2.5" />
        <path d="M14 14l-4 4 4 4M26 14l4 4-4 4M21.8 12.5l-3.6 11" />
        <path d="M13 34h14M20 30v4" stroke="#00A3E0" />
      </svg>
    );
  }

  if (lower.includes('data') || lower.includes('analisis') || lower.includes('eksperimen') || lower.includes('observasi')) {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="#0068B5" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M6 33h28" />
        <rect x="8.5" y="21" width="5" height="12" rx="1" />
        <rect x="17.5" y="14" width="5" height="19" rx="1" />
        <rect x="26.5" y="9" width="5" height="24" rx="1" />
        <path d="M9 15l8-5 11-3" stroke="#00A3E0" />
        <circle cx="28" cy="7" r="1.5" fill="#00A3E0" stroke="none" />
      </svg>
    );
  }

  if (lower.includes('kolabora') || lower.includes('komunika') || lower.includes('presentasi') || lower.includes('tim')) {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="#0068B5" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <circle cx="20" cy="12" r="4" />
        <path d="M13 27c0-3.8 3.1-6.5 7-6.5s7 2.7 7 6.5" />
        <circle cx="9.5" cy="15.5" r="3" stroke="#00A3E0" />
        <path d="M4.5 27c0-2.6 2-4.5 4.8-4.5 1.1 0 2.1.3 2.9.9" stroke="#00A3E0" />
        <circle cx="30.5" cy="15.5" r="3" stroke="#00A3E0" />
        <path d="M35.5 27c0-2.6-2-4.5-4.8-4.5-1.1 0-2.1.3-2.9.9" stroke="#00A3E0" />
      </svg>
    );
  }

  if (lower.includes('desain') || lower.includes('kreatif') || lower.includes('prototipe') || lower.includes('inovasi')) {
    return (
      <svg viewBox="0 0 40 40" fill="none" stroke="#0068B5" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        <path d="M20 6a10 10 0 0 0-6 18v3.5h12V24a10 10 0 0 0-6-18z" />
        <path d="M15.5 31h9M17 34.5h6" />
        <path d="M20 12v7M16.5 15.5h7" stroke="#00A3E0" />
      </svg>
    );
  }

  // Default: Intel SFI Computational / Analytical Thinking Head Icon
  return <SfiCircuitHeadIcon variant="Keterampilan" className={className} />;
}

/**
 * Official-style Intel® Skills for Innovation program badge used alongside the legal disclaimer box
 * at the bottom of the Section 5 Rubric page.
 */
export function IntelSfiProgramBadge({ className = '' }: { className?: string }) {
  return (
    <div
      className={`inline-flex items-center gap-2.5 bg-[#0068B5] text-white px-3.5 py-2.5 shrink-0 select-none ${className}`}
      style={{ borderLeft: '4px solid #00A3E0' }}
    >
      <div className="flex flex-col leading-none">
        <span className="text-[11pt] font-bold tracking-tight">
          intel<span className="text-[#00C7FD]">.</span>
        </span>
        <span className="text-[7.5pt] font-semibold tracking-wide text-sky-100 mt-1 whitespace-nowrap">
          Intel® Skills for Innovation
        </span>
      </div>
    </div>
  );
}

