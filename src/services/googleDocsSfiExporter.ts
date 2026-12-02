import { getTopicMeta, type SfiModulePackageV2 } from '../types/sfi';

interface RgbColor {
  red: number;
  green: number;
  blue: number;
}

interface TextRunSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  fontSizePt?: number;
  weight?: number;
  colorHex?: string;
}

interface StyledParagraphSpec {
  segments: TextRunSegment[];
  alignment?: 'START' | 'CENTER' | 'END' | 'JUSTIFIED';
  lineSpacingPct?: number;
  spaceAbovePt?: number;
  spaceBelowPt?: number;
  shadingHex?: string;
  borderBottomHex?: string;
  borderBottomPt?: number;
  borderTopHex?: string;
  borderTopPt?: number;
  keepWithNext?: boolean;
  namedStyleType?: 'NORMAL_TEXT' | 'TITLE' | 'HEADING_1' | 'HEADING_2' | 'HEADING_3';
}

interface TableCellSpec {
  paragraphs: StyledParagraphSpec[];
  bgHex?: string;
  paddingPt?: number;
  borderBottomHex?: string;
  borderBottomPt?: number;
  borderTopHex?: string;
  borderTopPt?: number;
  borderLeftHex?: string;
  borderRightHex?: string;
  contentAlignment?: 'TOP' | 'MIDDLE' | 'BOTTOM';
}

interface TableSpec {
  kind: 'table';
  rows: TableCellSpec[][];
  hasHeaderRow?: boolean;
  columnWidthsPt?: number[];
}

interface ParagraphsBlockSpec {
  kind: 'paragraphs';
  paragraphs: StyledParagraphSpec[];
}

interface PageBreakBlockSpec {
  kind: 'pageBreak';
}

type DocBlockSpec = TableSpec | ParagraphsBlockSpec | PageBreakBlockSpec;

const SFI_FONT = 'Plus Jakarta Sans';
const SFI_BLUE = '#0068B5';
const SFI_CYAN = '#00A3E0';
const SFI_NAVY = '#00285A';
const SFI_CHAPTER_BG = '#ECEEEF';
const SFI_SUMMARY_BG = '#F1F2F4';
const SFI_TEXT_DARK = '#1E293B';
const SFI_TEXT_MUTED = '#475569';
const SFI_WHITE = '#FFFFFF';

function hexToRgbColor(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    red: ((num >> 16) & 255) / 255,
    green: ((num >> 8) & 255) / 255,
    blue: (num & 255) / 255,
  };
}

function makeColorStyle(hex: string) {
  return { color: { rgbColor: hexToRgbColor(hex) } };
}

function makeBorder(hex: string, widthPt: number) {
  return {
    color: makeColorStyle(hex),
    width: { magnitude: widthPt, unit: 'PT' },
    dashStyle: 'SOLID',
  };
}

function makeNoBorder() {
  return {
    color: makeColorStyle('#FFFFFF'),
    width: { magnitude: 0, unit: 'PT' },
    dashStyle: 'SOLID',
  };
}

function buildTextRequestsForParagraphs(
  baseIndex: number,
  paragraphs: StyledParagraphSpec[],
  segmentId?: string
): Record<string, unknown>[] {
  const requests: Record<string, unknown>[] = [];
  const locSegment = segmentId ? { segmentId } : {};

  // Build combined text with '\n' separating paragraphs (no trailing '\n' because container already has one)
  const fullText = paragraphs
    .map((p) => p.segments.map((s) => s.text).join(''))
    .join('\n');

  if (fullText.length > 0) {
    requests.push({
      insertText: {
        location: { ...locSegment, index: baseIndex },
        text: fullText,
      },
    });
  }

  let cursor = baseIndex;
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const p = paragraphs[pIdx];
    const pStart = cursor;

    for (const seg of p.segments) {
      const segLen = seg.text.length;
      if (segLen > 0) {
        const textStyle: Record<string, unknown> = {
          weightedFontFamily: {
            fontFamily: SFI_FONT,
            weight: seg.weight ?? (seg.bold ? 700 : 400),
          },
          fontSize: { magnitude: seg.fontSizePt ?? 9.5, unit: 'PT' },
          foregroundColor: makeColorStyle(seg.colorHex ?? SFI_TEXT_DARK),
        };
        const fields = ['weightedFontFamily', 'fontSize', 'foregroundColor'];

        if (seg.bold !== undefined) {
          textStyle.bold = seg.bold;
          fields.push('bold');
        }
        if (seg.italic !== undefined) {
          textStyle.italic = seg.italic;
          fields.push('italic');
        }

        requests.push({
          updateTextStyle: {
            range: { ...locSegment, startIndex: cursor, endIndex: cursor + segLen },
            textStyle,
            fields: fields.join(','),
          },
        });
        cursor += segLen;
      }
    }

    // Paragraph ends after its newline terminator (either inserted '\n' or container's trailing '\n')
    const pEnd = cursor + 1;
    const paragraphStyle: Record<string, unknown> = {
      lineSpacing: p.lineSpacingPct ?? 145,
    };
    const pFields = ['lineSpacing'];

    if (p.alignment) {
      paragraphStyle.alignment = p.alignment;
      pFields.push('alignment');
    }
    if (p.namedStyleType) {
      paragraphStyle.namedStyleType = p.namedStyleType;
      pFields.push('namedStyleType');
    }
    if (p.spaceAbovePt !== undefined) {
      paragraphStyle.spaceAbove = { magnitude: p.spaceAbovePt, unit: 'PT' };
      pFields.push('spaceAbove');
    }
    if (p.spaceBelowPt !== undefined) {
      paragraphStyle.spaceBelow = { magnitude: p.spaceBelowPt, unit: 'PT' };
      pFields.push('spaceBelow');
    }
    if (p.shadingHex) {
      paragraphStyle.shading = { backgroundColor: makeColorStyle(p.shadingHex) };
      pFields.push('shading');
    }
    if (p.borderBottomHex && p.borderBottomPt) {
      paragraphStyle.borderBottom = {
        color: makeColorStyle(p.borderBottomHex),
        width: { magnitude: p.borderBottomPt, unit: 'PT' },
        padding: { magnitude: 6, unit: 'PT' },
        dashStyle: 'SOLID',
      };
      pFields.push('borderBottom');
    }
    if (p.borderTopHex && p.borderTopPt) {
      paragraphStyle.borderTop = {
        color: makeColorStyle(p.borderTopHex),
        width: { magnitude: p.borderTopPt, unit: 'PT' },
        padding: { magnitude: 6, unit: 'PT' },
        dashStyle: 'SOLID',
      };
      pFields.push('borderTop');
    }
    if (p.keepWithNext) {
      paragraphStyle.keepWithNext = true;
      pFields.push('keepWithNext');
    }

    requests.push({
      updateParagraphStyle: {
        range: { ...locSegment, startIndex: pStart, endIndex: pEnd },
        paragraphStyle,
        fields: pFields.join(','),
      },
    });

    if (pIdx < paragraphs.length - 1) {
      cursor += 1; // Advance past inserted '\n'
    }
  }

  return requests;
}

function makeChapterHeadingBlock(title: string): ParagraphsBlockSpec {
  return {
    kind: 'paragraphs',
    paragraphs: [
      {
        segments: [
          {
            text: `  ${title}`,
            fontSizePt: 18,
            weight: 400,
            colorHex: SFI_BLUE,
          },
        ],
        namedStyleType: 'HEADING_1',
        shadingHex: SFI_CHAPTER_BG,
        spaceAbovePt: 14,
        spaceBelowPt: 10,
        lineSpacingPct: 130,
        keepWithNext: true,
      },
    ],
  };
}

function makeHeaderCell(label: string, bgHex: string = SFI_BLUE): TableCellSpec {
  return {
    bgHex,
    paddingPt: 7,
    borderBottomHex: bgHex,
    borderBottomPt: 1,
    borderTopHex: bgHex,
    borderTopPt: 1,
    contentAlignment: 'MIDDLE',
    paragraphs: [
      {
        segments: [
          {
            text: label,
            bold: true,
            fontSizePt: 10,
            weight: 700,
            colorHex: SFI_WHITE,
          },
        ],
        lineSpacingPct: 130,
        spaceAbovePt: 0,
        spaceBelowPt: 0,
      },
    ],
  };
}

function makeBodyCell(paragraphs: StyledParagraphSpec[], bgHex?: string): TableCellSpec {
  return {
    bgHex,
    paddingPt: 7,
    borderBottomHex: SFI_CYAN,
    borderBottomPt: 1,
    contentAlignment: 'TOP',
    paragraphs,
  };
}

/**
 * Maps an Intel SFI V2.0 Educator Guide into an ordered list of rich Google Docs blocks
 * adhering strictly to official Intel SFI typography, colors, and A4 layout standards.
 */
function buildEducatorGuideBlocks(pkg: SfiModulePackageV2): DocBlockSpec[] {
  const {
    metadata,
    cover_summary,
    section_1_overview,
    section_2_preparation,
    section_3_activity_guide,
    section_4_troubleshooting,
    section_5_assessment_rubric,
    teacher_deck_slides,
  } = pkg;

  const blocks: DocBlockSpec[] = [];

  // 1. Official Top Multi-Color Segmented Bar (Age Badge + Topic Pillars with Sub-Skills)
  const topBannerCells: TableCellSpec[] = [
    {
      bgHex: metadata.theme_styling.age_badge_hex,
      paddingPt: 8,
      contentAlignment: 'MIDDLE',
      paragraphs: [
        {
          segments: [
            {
              text: metadata.age_group,
              bold: true,
              fontSizePt: 10,
              weight: 600,
              colorHex: SFI_WHITE,
            },
          ],
          alignment: 'CENTER',
          lineSpacingPct: 115,
        },
      ],
    },
    ...metadata.topics.map((t) => {
      const topicHex = getTopicMeta(t.topic_name).hex;
      return {
        bgHex: topicHex,
        paddingPt: 8,
        contentAlignment: 'MIDDLE' as const,
        paragraphs: [
          {
            segments: [
              {
                text: `${t.topic_name} | ${t.sub_skill}`,
                fontSizePt: 9.5,
                weight: 500,
                colorHex: SFI_WHITE,
              },
            ],
            alignment: 'CENTER' as const,
            lineSpacingPct: 115,
          },
        ],
      };
    }),
  ];

  const usableWidthPt = 511; // A4 (595.28pt) - 2 * 42pt margins
  const ageColWidth = 105;
  const remainingWidth = usableWidthPt - ageColWidth;
  const topicColWidth = Math.floor(remainingWidth / Math.max(1, metadata.topics.length));

  blocks.push({
    kind: 'table',
    rows: [topBannerCells],
    columnWidthsPt: [ageColWidth, ...metadata.topics.map(() => topicColWidth)],
  });

  // 2. Second Header Banner: Subject & Duration (#00A3E0) + Panduan Pendidik (#00285A)
  blocks.push({
    kind: 'table',
    rows: [
      [
        {
          bgHex: SFI_CYAN,
          paddingPt: 10,
          borderBottomHex: SFI_CYAN,
          borderBottomPt: 4,
          contentAlignment: 'MIDDLE',
          paragraphs: [
            {
              segments: [
                {
                  text: `${metadata.specific_subjects.join(', ') || metadata.subject_area}   ·   ${metadata.total_duration_minutes} menit`,
                  bold: true,
                  fontSizePt: 11.5,
                  weight: 600,
                  colorHex: SFI_WHITE,
                },
              ],
              alignment: 'START',
              lineSpacingPct: 120,
            },
          ],
        },
        {
          bgHex: SFI_NAVY,
          paddingPt: 10,
          borderBottomHex: SFI_CYAN,
          borderBottomPt: 4,
          contentAlignment: 'MIDDLE',
          paragraphs: [
            {
              segments: [
                {
                  text: 'Panduan Pendidik',
                  fontSizePt: 12,
                  weight: 400,
                  colorHex: SFI_WHITE,
                },
              ],
              alignment: 'CENTER',
              lineSpacingPct: 120,
            },
          ],
        },
      ],
    ],
    columnWidthsPt: [356, 155],
  });

  // 3. Official Cover Title (34pt Light #0068B5) + Summary Strip (#F1F2F4 with 4pt #00A3E0 bottom border)
  blocks.push({
    kind: 'paragraphs',
    paragraphs: [
      {
        segments: [
          {
            text: metadata.title,
            fontSizePt: 34,
            weight: 300,
            colorHex: SFI_BLUE,
          },
        ],
        namedStyleType: 'TITLE',
        spaceAbovePt: 18,
        spaceBelowPt: 10,
        lineSpacingPct: 115,
      },
      {
        segments: [
          {
            text: 'Ringkasan: ',
            bold: true,
            fontSizePt: 10,
            weight: 700,
            colorHex: SFI_BLUE,
          },
          {
            text: cover_summary.summary,
            fontSizePt: 10,
            weight: 400,
            colorHex: SFI_BLUE,
          },
        ],
        shadingHex: SFI_SUMMARY_BG,
        borderBottomHex: SFI_CYAN,
        borderBottomPt: 4,
        spaceAbovePt: 4,
        spaceBelowPt: 14,
        lineSpacingPct: 145,
      },
    ],
  });

  // 4. Cover Two-Column Body Table (Left: Konsep Kunci & Perangkat Lunak | Right: Tujuan, Hasil, Aplikasi Dunia Nyata)
  const leftCoverParagraphs: StyledParagraphSpec[] = [
    {
      segments: [{ text: ' Key Concepts', bold: true, fontSizePt: 10, weight: 700, colorHex: SFI_WHITE }],
      shadingHex: SFI_CYAN,
      spaceAbovePt: 2,
      spaceBelowPt: 6,
      lineSpacingPct: 130,
    },
    ...cover_summary.key_concepts.map((c) => ({
      segments: [{ text: `• ${c}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 3,
      lineSpacingPct: 145,
    })),
    {
      segments: [{ text: ' Software', bold: true, fontSizePt: 10, weight: 700, colorHex: SFI_WHITE }],
      shadingHex: SFI_CYAN,
      spaceAbovePt: 12,
      spaceBelowPt: 6,
      lineSpacingPct: 130,
    },
    ...cover_summary.software_and_tools.map((s) => ({
      segments: [{ text: `• ${s}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 3,
      lineSpacingPct: 145,
    })),
  ];

  const rightCoverParagraphs: StyledParagraphSpec[] = [
    {
      segments: [{ text: 'Tujuan Instruksional', fontSizePt: 18, weight: 400, colorHex: SFI_BLUE }],
      namedStyleType: 'HEADING_2',
      spaceAbovePt: 0,
      spaceBelowPt: 6,
      lineSpacingPct: 125,
    },
    {
      segments: [{ text: 'Peserta didik akan dapat:', fontSizePt: 9.5, colorHex: SFI_TEXT_MUTED }],
      spaceBelowPt: 4,
      lineSpacingPct: 145,
    },
    ...cover_summary.learning_objectives.map((obj, idx) => ({
      segments: [{ text: `${idx + 1}. ${obj}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 3,
      lineSpacingPct: 145,
    })),
    {
      segments: [{ text: 'Hasil Pembelajaran', fontSizePt: 18, weight: 400, colorHex: SFI_BLUE }],
      namedStyleType: 'HEADING_2',
      spaceAbovePt: 12,
      spaceBelowPt: 6,
      lineSpacingPct: 125,
    },
    ...cover_summary.learning_outcomes.map((out) => ({
      segments: [{ text: `• ${out}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 3,
      lineSpacingPct: 145,
    })),
    {
      segments: [{ text: 'Aplikasi Dunia Nyata', fontSizePt: 18, weight: 400, colorHex: SFI_BLUE }],
      namedStyleType: 'HEADING_2',
      spaceAbovePt: 12,
      spaceBelowPt: 4,
      lineSpacingPct: 125,
    },
    {
      segments: [{ text: cover_summary.real_world_applications, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 4,
      lineSpacingPct: 145,
    },
  ];

  blocks.push({
    kind: 'table',
    rows: [
      [
        {
          paddingPt: 8,
          contentAlignment: 'TOP',
          paragraphs: leftCoverParagraphs,
        },
        {
          paddingPt: 10,
          contentAlignment: 'TOP',
          paragraphs: rightCoverParagraphs,
        },
      ],
    ],
    columnWidthsPt: [155, 356],
  });

  // ================= PAGE 2: SECTION 1 RINGKASAN PELAJARAN =================
  blocks.push({ kind: 'pageBreak' });
  blocks.push(makeChapterHeadingBlock('1. Ringkasan Pelajaran'));

  const mapPhaseLabel = (phase: string) => (phase === 'Perkenalan' ? 'Pendahuluan' : phase);

  const overviewRows: TableCellSpec[][] = [
    [
      makeHeaderCell('Fase, Durasi & Slide'),
      makeHeaderCell('Aktivitas'),
      makeHeaderCell('Keterampilan Inovasi'),
    ],
    ...section_1_overview.map((ov) => [
      makeBodyCell([
        {
          segments: [{ text: mapPhaseLabel(ov.phase), bold: true, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          spaceBelowPt: 2,
          lineSpacingPct: 145,
        },
        {
          segments: [{ text: `(${ov.duration_minutes} menit)`, bold: true, fontSizePt: 9.5, colorHex: SFI_TEXT_MUTED }],
          spaceBelowPt: 2,
          lineSpacingPct: 145,
        },
        {
          segments: [{ text: ov.slide_range, bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE }],
          lineSpacingPct: 145,
        },
      ]),
      makeBodyCell(
        ov.activity_highlights.map((act) => ({
          segments: [{ text: `• ${act}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          spaceBelowPt: 4,
          lineSpacingPct: 145,
        }))
      ),
      makeBodyCell(
        ov.innovation_skills.map((skill) => ({
          segments: [{ text: skill, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          spaceBelowPt: 3,
          lineSpacingPct: 145,
        }))
      ),
    ]),
  ];

  blocks.push({
    kind: 'table',
    hasHeaderRow: true,
    rows: overviewRows,
    columnWidthsPt: [115, 266, 130],
  });

  // ================= SECTION 2: PERSIAPAN SESI =================
  blocks.push(makeChapterHeadingBlock('2. Persiapan Sesi'));

  const prepParagraphs: StyledParagraphSpec[] = [
    {
      segments: [{ text: 'Logistik', bold: true, fontSizePt: 11, colorHex: SFI_BLUE }],
      borderBottomHex: SFI_CYAN,
      borderBottomPt: 1,
      spaceAbovePt: 6,
      spaceBelowPt: 6,
      keepWithNext: true,
    },
    ...section_2_preparation.logistics_items.map((item) => ({
      segments: [{ text: `• ${item}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 3,
      lineSpacingPct: 145,
    })),
    {
      segments: [{ text: 'Instalasi', bold: true, fontSizePt: 11, colorHex: SFI_BLUE }],
      borderBottomHex: SFI_CYAN,
      borderBottomPt: 1,
      spaceAbovePt: 10,
      spaceBelowPt: 6,
      keepWithNext: true,
    },
    ...section_2_preparation.installation_steps.map((step, idx) => ({
      segments: [{ text: `${idx + 1}. ${step}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
      spaceBelowPt: 3,
      lineSpacingPct: 145,
    })),
  ];

  if (section_2_preparation.additional_notes) {
    prepParagraphs.push({
      segments: [
        { text: 'Catatan Tambahan & Diferensiasi: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
        { text: section_2_preparation.additional_notes, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
      ],
      shadingHex: SFI_SUMMARY_BG,
      spaceAbovePt: 10,
      spaceBelowPt: 6,
      lineSpacingPct: 145,
    });
  }

  blocks.push({ kind: 'paragraphs', paragraphs: prepParagraphs });

  // ================= SECTION 3: PANDUAN KEGIATAN (SYNCED FROM TEACHER DECK) =================
  blocks.push({ kind: 'pageBreak' });
  blocks.push(makeChapterHeadingBlock('3. Panduan Kegiatan'));

  const guideSummaryParagraphs: StyledParagraphSpec[] = [
    {
      segments: [
        { text: 'Pendahuluan: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
        { text: section_3_activity_guide.introduction_summary, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
      ],
      spaceBelowPt: 4,
      lineSpacingPct: 145,
    },
    {
      segments: [
        { text: 'Pengembangan: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
        { text: section_3_activity_guide.development_summary, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
      ],
      spaceBelowPt: 4,
      lineSpacingPct: 145,
    },
    {
      segments: [
        { text: 'Kesimpulan: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
        { text: section_3_activity_guide.conclusion_summary, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
      ],
      spaceBelowPt: 8,
      lineSpacingPct: 145,
    },
  ];

  if (section_3_activity_guide.has_branching_options) {
    guideSummaryParagraphs.push({
      segments: [
        { text: 'Jalur Cabang Kegiatan — ', bold: true, fontSizePt: 9.5, colorHex: SFI_NAVY },
        {
          text: `${section_3_activity_guide.option_1_label || 'Opsi 1 (Non-Tech)'}  |  ${section_3_activity_guide.option_2_label || 'Opsi 2 (Tech)'}`,
          fontSizePt: 9.5,
          colorHex: SFI_TEXT_DARK,
        },
      ],
      shadingHex: SFI_SUMMARY_BG,
      spaceBelowPt: 10,
      lineSpacingPct: 145,
    });
  }

  blocks.push({ kind: 'paragraphs', paragraphs: guideSummaryParagraphs });

  const slideRows: TableCellSpec[][] = [
    [
      makeHeaderCell('Slide'),
      makeHeaderCell('Judul & Konten Layar'),
      makeHeaderCell('Panduan Fasilitasi & Pertanyaan Pemantik'),
    ],
    ...teacher_deck_slides.map((slide) => {
      const slideMetaParas: StyledParagraphSpec[] = [
        {
          segments: [{ text: `Slide ${slide.slide_number}`, bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE }],
          spaceBelowPt: 2,
          lineSpacingPct: 135,
        },
        {
          segments: [{ text: mapPhaseLabel(slide.phase), fontSizePt: 8.5, colorHex: SFI_TEXT_MUTED }],
          lineSpacingPct: 135,
        },
      ];
      if (slide.branch_track !== 'ALL') {
        slideMetaParas.push({
          segments: [
            {
              text: slide.branch_track === 'OPTION_1_NON_TECH' ? 'Opsi 1 (Non-Tech)' : 'Opsi 2 (Tech)',
              bold: true,
              fontSizePt: 8,
              colorHex: SFI_NAVY,
            },
          ],
          spaceAbovePt: 3,
          lineSpacingPct: 130,
        });
      }

      const contentParas: StyledParagraphSpec[] = [
        {
          segments: [{ text: slide.slide_title, bold: true, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          spaceBelowPt: 3,
          lineSpacingPct: 140,
        },
        ...slide.bullet_points.map((b) => ({
          segments: [{ text: `• ${b}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          spaceBelowPt: 2,
          lineSpacingPct: 145,
        })),
      ];
      if (slide.on_screen_question) {
        contentParas.push({
          segments: [
            {
              text: `“${slide.on_screen_question}”`,
              italic: true,
              fontSizePt: 9,
              colorHex: SFI_BLUE,
            },
          ],
          spaceAbovePt: 3,
          lineSpacingPct: 140,
        });
      }

      const scriptParas: StyledParagraphSpec[] = slide.educator_script_actions.map((act) => ({
        segments: [{ text: `• ${act}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
        spaceBelowPt: 2.5,
        lineSpacingPct: 145,
      }));
      if (slide.guiding_questions && slide.guiding_questions.length > 0) {
        scriptParas.push({
          segments: [
            { text: 'Pertanyaan Pemantik: ', bold: true, fontSizePt: 9, colorHex: SFI_TEXT_DARK },
            { text: slide.guiding_questions.join(' · '), fontSizePt: 9, colorHex: SFI_TEXT_MUTED },
          ],
          spaceAbovePt: 4,
          lineSpacingPct: 140,
        });
      }
      if (slide.sfi_callout_type && slide.sfi_callout_type !== 'NONE') {
        const calloutPrefix = slide.sfi_callout_type === 'Mindset' ? 'Pola pikir' : 'Keahlian';
        const rawTitle = (slide.sfi_callout_title || '').trim();
        const primaryTopic = metadata.topics[0];
        const calloutSuffix = rawTitle.includes('|')
          ? rawTitle
          : primaryTopic
          ? `${primaryTopic.topic_name} | ${rawTitle || primaryTopic.sub_skill}`
          : rawTitle;
        scriptParas.push({
          segments: [
            {
              text: `${calloutPrefix}: ${calloutSuffix} — `,
              bold: true,
              fontSizePt: 8.5,
              colorHex: SFI_BLUE,
            },
            {
              text: slide.sfi_callout_text || '',
              fontSizePt: 8.5,
              colorHex: SFI_TEXT_DARK,
            },
          ],
          shadingHex: '#F0F9FF',
          spaceAbovePt: 4,
          lineSpacingPct: 140,
        });
      }

      return [
        makeBodyCell(slideMetaParas),
        makeBodyCell(contentParas),
        makeBodyCell(scriptParas),
      ];
    }),
  ];

  blocks.push({
    kind: 'table',
    hasHeaderRow: true,
    rows: slideRows,
    columnWidthsPt: [76, 175, 260],
  });

  // ================= PAGE BREAK -> SECTION 4 TROUBLESHOOTING & SECTION 5 RUBRIC =================
  blocks.push({ kind: 'pageBreak' });
  blocks.push(makeChapterHeadingBlock('4. Tips Pemecahan Masalah'));
  blocks.push({
    kind: 'paragraphs',
    paragraphs: [
      {
        segments: [{ text: 'Kesalahan & Masalah Umum', bold: true, fontSizePt: 11, colorHex: SFI_BLUE }],
        borderBottomHex: SFI_CYAN,
        borderBottomPt: 1,
        spaceAbovePt: 4,
        spaceBelowPt: 6,
        keepWithNext: true,
      },
    ],
  });

  const troubleshootingRows: TableCellSpec[][] = [
    [
      makeHeaderCell('No.'),
      makeHeaderCell('Masalah'),
      makeHeaderCell('Kemungkinan Penyebab'),
      makeHeaderCell('Solusi Operasional'),
    ],
    ...section_4_troubleshooting.map((item) => [
      makeBodyCell([
        {
          segments: [{ text: String(item.item_number), bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE }],
          lineSpacingPct: 145,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: item.problem, bold: true, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 145,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: item.possible_cause, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 145,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: item.resolution, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 145,
        },
      ]),
    ]),
  ];

  blocks.push({
    kind: 'table',
    hasHeaderRow: true,
    rows: troubleshootingRows,
    columnWidthsPt: [36, 145, 145, 185],
  });

  blocks.push({ kind: 'pageBreak' });
  blocks.push(makeChapterHeadingBlock('5. Rubrik Penilaian'));

  const rubricRows: TableCellSpec[][] = [
    [
      makeHeaderCell('Fokus', '#00A3E0'),
      makeHeaderCell('Hasil Pembelajaran', '#0077C8'),
      makeHeaderCell('Mendekati Harapan', '#005A9E'),
      makeHeaderCell('Memenuhi Ekspektasi', '#00427A'),
      makeHeaderCell('Melebihi Ekspektasi', '#002B54'),
    ],
    ...section_5_assessment_rubric.map((row) => [
      makeBodyCell([
        {
          segments: [{ text: row.skill_focus, bold: true, fontSizePt: 9, colorHex: SFI_BLUE }],
          lineSpacingPct: 140,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: row.learning_outcome, fontSizePt: 9, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 140,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: row.approaching_expectations, fontSizePt: 9, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 145,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: row.meets_expectations, fontSizePt: 9, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 145,
        },
      ]),
      makeBodyCell([
        {
          segments: [{ text: row.exceeds_expectations, fontSizePt: 9, colorHex: SFI_TEXT_DARK }],
          lineSpacingPct: 145,
        },
      ]),
    ]),
  ];

  blocks.push({
    kind: 'table',
    hasHeaderRow: true,
    rows: rubricRows,
    columnWidthsPt: [82, 107, 107, 107, 108],
  });

  return blocks;
}

/**
 * Maps an Intel SFI V2.0 Student Worksheet (LKPD) into rich Google Docs A4 blocks
 * adapted to the module's age group (05–10, 10–14, 14–19).
 */
function buildStudentWorksheetBlocks(pkg: SfiModulePackageV2): DocBlockSpec[] {
  const { metadata, student_worksheet } = pkg;
  const blocks: DocBlockSpec[] = [];
  const usableWidthPt = 511;

  // 1. Official Top Multi-Color Segmented Bar (Age Badge + Topic Pillars)
  const ageColWidth = 105;
  const remainingWidth = usableWidthPt - ageColWidth;
  const topicColWidth = Math.floor(remainingWidth / Math.max(1, metadata.topics.length));

  blocks.push({
    kind: 'table',
    rows: [
      [
        {
          bgHex: metadata.theme_styling.age_badge_hex,
          paddingPt: 8,
          contentAlignment: 'MIDDLE',
          paragraphs: [
            {
              segments: [
                {
                  text: metadata.age_group,
                  bold: true,
                  fontSizePt: 10,
                  weight: 600,
                  colorHex: SFI_WHITE,
                },
              ],
              alignment: 'CENTER',
              lineSpacingPct: 115,
            },
          ],
        },
        ...metadata.topics.map((t) => ({
          bgHex: getTopicMeta(t.topic_name).hex,
          paddingPt: 8,
          contentAlignment: 'MIDDLE' as const,
          paragraphs: [
            {
              segments: [
                {
                  text: `${t.topic_name} | ${t.sub_skill}`,
                  fontSizePt: 9.5,
                  weight: 500,
                  colorHex: SFI_WHITE,
                },
              ],
              alignment: 'CENTER' as const,
              lineSpacingPct: 115,
            },
          ],
        })),
      ],
    ],
    columnWidthsPt: [ageColWidth, ...metadata.topics.map(() => topicColWidth)],
  });

  // 2. Worksheet Identity Banner + Student Name/Class Row
  blocks.push({
    kind: 'table',
    rows: [
      [
        {
          bgHex: SFI_CYAN,
          paddingPt: 9,
          borderBottomHex: SFI_CYAN,
          borderBottomPt: 3,
          contentAlignment: 'MIDDLE',
          paragraphs: [
            {
              segments: [
                {
                  text: `${metadata.specific_subjects.join(', ') || metadata.subject_area}   ·   Adaptasi ${student_worksheet.age_adaptation_level}`,
                  bold: true,
                  fontSizePt: 10.5,
                  weight: 600,
                  colorHex: SFI_WHITE,
                },
              ],
              alignment: 'START',
              lineSpacingPct: 120,
            },
          ],
        },
        {
          bgHex: SFI_NAVY,
          paddingPt: 9,
          borderBottomHex: SFI_CYAN,
          borderBottomPt: 3,
          contentAlignment: 'MIDDLE',
          paragraphs: [
            {
              segments: [
                {
                  text: 'Lembar Kerja Siswa',
                  fontSizePt: 11,
                  weight: 500,
                  colorHex: SFI_WHITE,
                },
              ],
              alignment: 'CENTER',
              lineSpacingPct: 120,
            },
          ],
        },
      ],
    ],
    columnWidthsPt: [356, 155],
  });

  // Student Info Fill-in Bar
  blocks.push({
    kind: 'table',
    rows: [
      [
        makeBodyCell(
          [
            {
              segments: [
                { text: 'Nama Peserta Didik: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
                { text: '______________________________', fontSizePt: 9.5, colorHex: SFI_TEXT_MUTED },
              ],
              lineSpacingPct: 130,
            },
          ],
          '#F8FAFC'
        ),
        makeBodyCell(
          [
            {
              segments: [
                { text: 'Kelas / Kelompok: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
                { text: '____________', fontSizePt: 9.5, colorHex: SFI_TEXT_MUTED },
              ],
              lineSpacingPct: 130,
            },
          ],
          '#F8FAFC'
        ),
        makeBodyCell(
          [
            {
              segments: [
                { text: 'Tanggal: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
                { text: '____________', fontSizePt: 9.5, colorHex: SFI_TEXT_MUTED },
              ],
              lineSpacingPct: 130,
            },
          ],
          '#F8FAFC'
        ),
      ],
    ],
    columnWidthsPt: [235, 146, 130],
  });

  // 3. Worksheet Title + Mission Story & Goal
  blocks.push({
    kind: 'paragraphs',
    paragraphs: [
      {
        segments: [
          {
            text: `LKPD: ${metadata.title}`,
            fontSizePt: 24,
            weight: 400,
            colorHex: SFI_BLUE,
          },
        ],
        namedStyleType: 'TITLE',
        spaceAbovePt: 14,
        spaceBelowPt: 8,
        lineSpacingPct: 115,
      },
      {
        segments: [
          { text: 'Misi Pembelajaran: ', bold: true, fontSizePt: 10, colorHex: SFI_BLUE },
          { text: student_worksheet.mission_story, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
        ],
        shadingHex: '#F0F7FC',
        borderBottomHex: SFI_CYAN,
        borderBottomPt: 2,
        spaceAbovePt: 4,
        spaceBelowPt: 6,
        lineSpacingPct: 145,
      },
      {
        segments: [
          { text: 'Target Misi: ', bold: true, fontSizePt: 9.5, colorHex: SFI_NAVY },
          { text: student_worksheet.mission_goal, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
        ],
        spaceAbovePt: 2,
        spaceBelowPt: 12,
        lineSpacingPct: 145,
      },
    ],
  });

  // 4. Numbered Student Tasks (Adapted by task_type)
  for (const task of student_worksheet.tasks) {
    blocks.push(
      makeChapterHeadingBlock(
        `Tugas ${task.task_number}: ${task.task_title} (${task.linked_slide_range})`
      )
    );

    const introParagraphs: StyledParagraphSpec[] = [
      {
        segments: [
          { text: 'Instruksi: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
          { text: task.instructions, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
        ],
        spaceAbovePt: 2,
        spaceBelowPt: 8,
        lineSpacingPct: 145,
      },
    ];
    blocks.push({ kind: 'paragraphs', paragraphs: introParagraphs });

    if (task.task_type === 'OBSERVATION_TABLE' || (task.table_columns && task.table_columns.length > 0)) {
      const cols =
        task.table_columns && task.table_columns.length > 0
          ? task.table_columns
          : ['No.', 'Objek / Percobaan', 'Hasil Pengamatan', 'Catatan Analisis'];
      const rowCount = Math.max(3, Math.min(8, task.table_row_count || 4));
      const colWidth = Math.floor(usableWidthPt / cols.length);

      const tableRows: TableCellSpec[][] = [
        cols.map((col) => makeHeaderCell(col)),
        ...Array.from({ length: rowCount }).map((_, rIdx) =>
          cols.map((__, cIdx) => ({
            paddingPt: 8,
            borderBottomHex: '#CBD5E1',
            borderBottomPt: 1,
            borderLeftHex: '#CBD5E1',
            borderRightHex: '#CBD5E1',
            contentAlignment: 'TOP' as const,
            paragraphs: [
              {
                segments: [
                  {
                    text: cIdx === 0 ? `${rIdx + 1}. ` : ' ',
                    fontSizePt: 9.5,
                    colorHex: SFI_TEXT_MUTED,
                  },
                ],
                spaceBelowPt: 10,
                lineSpacingPct: 140,
              },
            ],
          }))
        ),
      ];

      blocks.push({
        kind: 'table',
        hasHeaderRow: true,
        rows: tableRows,
        columnWidthsPt: cols.map(() => colWidth),
      });
    }

    if (task.task_type === 'DRAWING_SKETCH_BOX' || task.task_type === 'FLOWCHART_DIAGRAM') {
      const boxTitle =
        task.task_type === 'FLOWCHART_DIAGRAM'
          ? 'Area Diagram Alir (Flowchart) / Pemetaan Logika'
          : 'Area Sketsa / Gambar Peserta Didik';
      blocks.push({
        kind: 'table',
        rows: [
          [
            {
              bgHex: '#F8FAFC',
              paddingPt: 12,
              borderTopHex: SFI_CYAN,
              borderTopPt: 1.5,
              borderBottomHex: SFI_CYAN,
              borderBottomPt: 1.5,
              borderLeftHex: SFI_CYAN,
              borderRightHex: SFI_CYAN,
              contentAlignment: 'TOP',
              paragraphs: [
                {
                  segments: [{ text: boxTitle, bold: true, fontSizePt: 9, colorHex: SFI_BLUE }],
                  spaceBelowPt: 60,
                  lineSpacingPct: 130,
                },
                {
                  segments: [
                    {
                      text: '(Gunakan ruang ini untuk menggambar sketsa, alur langkah, atau diagram hasil karyamu)',
                      italic: true,
                      fontSizePt: 8.5,
                      colorHex: SFI_TEXT_MUTED,
                    },
                  ],
                  alignment: 'CENTER',
                  spaceAbovePt: 36,
                  lineSpacingPct: 120,
                },
              ],
            },
          ],
        ],
        columnWidthsPt: [usableWidthPt],
      });
    }

    if (task.task_type === 'CODE_OR_PARAMETER_LAB') {
      blocks.push({
        kind: 'table',
        rows: [
          [
            makeHeaderCell('Parameter / Baris Kode Uji'),
            makeHeaderCell('Hasil Keluaran Sistem'),
            makeHeaderCell('Analisis Batas Sistem / Edge Case'),
          ],
          ...Array.from({ length: 4 }).map((_, idx) => [
            makeBodyCell([
              { segments: [{ text: `Eksperimen ${idx + 1}:`, fontSizePt: 9, colorHex: SFI_TEXT_MUTED }], spaceBelowPt: 14 },
            ]),
            makeBodyCell([
              { segments: [{ text: ' ', fontSizePt: 9, colorHex: SFI_TEXT_DARK }], spaceBelowPt: 14 },
            ]),
            makeBodyCell([
              { segments: [{ text: ' ', fontSizePt: 9, colorHex: SFI_TEXT_DARK }], spaceBelowPt: 14 },
            ]),
          ]),
        ],
        hasHeaderRow: true,
        columnWidthsPt: [165, 165, 181],
      });
    }

    if (task.questions && task.questions.length > 0) {
      const qParas: StyledParagraphSpec[] = [];
      task.questions.forEach((q, qIdx) => {
        qParas.push({
          segments: [
            { text: `${qIdx + 1}. ${q.prompt}`, bold: true, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
          ],
          spaceAbovePt: 6,
          spaceBelowPt: q.age_hint ? 2 : 4,
          lineSpacingPct: 140,
        });
        if (q.age_hint) {
          qParas.push({
            segments: [
              { text: `Petunjuk: ${q.age_hint}`, italic: true, fontSizePt: 8.5, colorHex: SFI_BLUE },
            ],
            spaceBelowPt: 4,
            lineSpacingPct: 135,
          });
        }
        const lineCount = Math.max(1, Math.min(5, q.answer_lines || 2));
        for (let l = 0; l < lineCount; l++) {
          qParas.push({
            segments: [
              {
                text:
                  l === 0
                    ? 'Jawaban: ____________________________________________________________________________'
                    : '_____________________________________________________________________________________',
                fontSizePt: 9.5,
                colorHex: '#94A3B8',
              },
            ],
            spaceBelowPt: l === lineCount - 1 ? 6 : 2,
            lineSpacingPct: 155,
          });
        }
      });
      blocks.push({ kind: 'paragraphs', paragraphs: qParas });
    }
  }

  // 5. Challenge Lab Section
  const lab = student_worksheet.challenge_lab;
  if (lab) {
    blocks.push({ kind: 'pageBreak' });
    blocks.push(makeChapterHeadingBlock('Tantangan Inovasi (Challenge Lab)'));

    const labParas: StyledParagraphSpec[] = [
      {
        segments: [
          { text: 'Pernyataan Masalah: ', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
          { text: lab.problem_statement, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK },
        ],
        spaceBelowPt: 8,
        lineSpacingPct: 145,
      },
      {
        segments: [{ text: 'Batasan & Kriteria Keberhasilan:', bold: true, fontSizePt: 10, colorHex: SFI_NAVY }],
        spaceBelowPt: 4,
        lineSpacingPct: 135,
      },
      ...lab.constraints.map((c) => ({
        segments: [{ text: `• ${c}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
        spaceBelowPt: 3,
        lineSpacingPct: 145,
      })),
      {
        segments: [{ text: 'Panduan Perancangan Solusi:', bold: true, fontSizePt: 10, colorHex: SFI_NAVY }],
        spaceAbovePt: 8,
        spaceBelowPt: 4,
        lineSpacingPct: 135,
      },
      ...lab.design_prompts.map((p, idx) => ({
        segments: [{ text: `${idx + 1}. ${p}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
        spaceBelowPt: 4,
        lineSpacingPct: 145,
      })),
    ];

    blocks.push({ kind: 'paragraphs', paragraphs: labParas });

    blocks.push({
      kind: 'table',
      rows: [
        [
          {
            bgHex: '#F8FAFC',
            paddingPt: 12,
            borderTopHex: SFI_BLUE,
            borderTopPt: 1.5,
            borderBottomHex: SFI_BLUE,
            borderBottomPt: 1.5,
            borderLeftHex: SFI_BLUE,
            borderRightHex: SFI_BLUE,
            contentAlignment: 'TOP',
            paragraphs: [
              {
                segments: [
                  { text: 'Catatan Rancangan / Prototipe Solusi Tim', bold: true, fontSizePt: 9.5, colorHex: SFI_BLUE },
                ],
                spaceBelowPt: 70,
              },
            ],
          },
        ],
      ],
      columnWidthsPt: [usableWidthPt],
    });
  }

  // 6. Reflection & Skill Checklist
  const refl = student_worksheet.reflection;
  if (refl) {
    blocks.push(makeChapterHeadingBlock('Refleksi & Daftar Periksa Keterampilan'));

    const reflParas: StyledParagraphSpec[] = [
      {
        segments: [{ text: 'Pertanyaan Refleksi:', bold: true, fontSizePt: 10, colorHex: SFI_BLUE }],
        spaceBelowPt: 4,
      },
    ];
    refl.reflection_questions.forEach((rq, idx) => {
      reflParas.push({
        segments: [{ text: `${idx + 1}. ${rq}`, bold: true, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
        spaceAbovePt: 4,
        spaceBelowPt: 2,
        lineSpacingPct: 140,
      });
      reflParas.push({
        segments: [
          {
            text: '___________________________________________________________________________________',
            fontSizePt: 9.5,
            colorHex: '#94A3B8',
          },
        ],
        spaceBelowPt: 6,
        lineSpacingPct: 155,
      });
    });

    reflParas.push({
      segments: [{ text: 'Daftar Periksa Keterampilan (Beri tanda centang ✓):', bold: true, fontSizePt: 10, colorHex: SFI_BLUE }],
      spaceAbovePt: 10,
      spaceBelowPt: 4,
    });
    refl.skill_checklist.forEach((item) => {
      reflParas.push({
        segments: [{ text: `☐  ${item}`, fontSizePt: 9.5, colorHex: SFI_TEXT_DARK }],
        spaceBelowPt: 4,
        lineSpacingPct: 145,
      });
    });

    blocks.push({ kind: 'paragraphs', paragraphs: reflParas });
  }

  return blocks;
}

/**
 * Shared A4 Google Docs API engine: creates doc, configures A4 margins & running header/footer,
 * builds table skeletons, and populates content + styles in strict descending UTF-16 index order.
 */
async function pushSfiBlocksToGoogleDoc(options: {
  pkg: SfiModulePackageV2;
  docTitle: string;
  footerDocTypeLabel: string;
  blocks: DocBlockSpec[];
  accessToken: string;
}): Promise<{ id: string; title: string; url: string }> {
  const { pkg, docTitle, footerDocTypeLabel, blocks, accessToken } = options;

  // 1. Create empty Google Doc
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: docTitle }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal membuat Google Doc baru (${createRes.status}): ${errText.slice(0, 200)}`);
  }

  const created = await createRes.json();
  const documentId: string = created.documentId;

  // 2. BatchUpdate #1 — Configure A4 page layout, create Running Header & Footer, and append structural skeleton
  const skeletonRequests: Record<string, unknown>[] = [
    {
      updateDocumentStyle: {
        documentStyle: {
          pageSize: {
            width: { magnitude: 595.28, unit: 'PT' },
            height: { magnitude: 841.89, unit: 'PT' },
          },
          marginTop: { magnitude: 42, unit: 'PT' },
          marginBottom: { magnitude: 42, unit: 'PT' },
          marginLeft: { magnitude: 42, unit: 'PT' },
          marginRight: { magnitude: 42, unit: 'PT' },
          marginHeader: { magnitude: 18, unit: 'PT' },
          marginFooter: { magnitude: 18, unit: 'PT' },
          useFirstPageHeaderFooter: false,
        },
        fields:
          'pageSize,marginTop,marginBottom,marginLeft,marginRight,marginHeader,marginFooter,useFirstPageHeaderFooter',
      },
    },
    {
      createHeader: {
        type: 'DEFAULT',
        sectionBreakLocation: { index: 0 },
      },
    },
    {
      createFooter: {
        type: 'DEFAULT',
        sectionBreakLocation: { index: 0 },
      },
    },
  ];

  // Append unique anchor placeholders for paragraph blocks + native tables + page breaks in exact order
  let paraBlockIdx = 0;
  for (const block of blocks) {
    if (block.kind === 'table') {
      const rows = block.rows.length;
      const cols = block.rows[0]?.length ?? 1;
      skeletonRequests.push({
        insertTable: {
          rows,
          columns: cols,
          endOfSegmentLocation: { segmentId: '' },
        },
      });
    } else if (block.kind === 'pageBreak') {
      skeletonRequests.push({
        insertPageBreak: {
          endOfSegmentLocation: { segmentId: '' },
        },
      });
    } else {
      const token = `[[SFI_PARA_BLOCK_${paraBlockIdx}]]\n`;
      paraBlockIdx += 1;
      skeletonRequests.push({
        insertText: {
          endOfSegmentLocation: { segmentId: '' },
          text: token,
        },
      });
    }
  }

  const skelRes = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests: skeletonRequests }),
  });

  if (!skelRes.ok) {
    const errText = await skelRes.text();
    throw new Error(`Gagal membangun kerangka A4 Google Doc (${skelRes.status}): ${errText.slice(0, 220)}`);
  }

  const skelReplies = await skelRes.json();
  const headerId: string | undefined = skelReplies?.replies?.[1]?.createHeader?.headerId;
  const footerId: string | undefined = skelReplies?.replies?.[2]?.createFooter?.footerId;

  // 3. Fetch document structure to read exact Google Docs UTF-16 start indices for every table, cell, and anchor
  const docRes = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!docRes.ok) {
    const errText = await docRes.text();
    throw new Error(`Gagal membaca struktur Google Doc (${docRes.status}): ${errText.slice(0, 200)}`);
  }
  const docJson = await docRes.json();
  const bodyContent: any[] = docJson?.body?.content ?? [];

  const tableElements = bodyContent.filter((el) => Boolean(el.table));
  const tableSpecs = blocks.filter((b): b is TableSpec => b.kind === 'table');
  const paraBlockSpecs = blocks.filter((b): b is ParagraphsBlockSpec => b.kind === 'paragraphs');

  // Map anchor tokens to their exact paragraph startIndex / endIndex
  const anchorPositions = new Map<number, { startIndex: number; endIndex: number; tokenLen: number }>();
  for (const el of bodyContent) {
    if (!el.paragraph) continue;
    const text = (el.paragraph.elements ?? [])
      .map((pe: any) => pe.textRun?.content ?? '')
      .join('');
    const match = text.match(/\[\[SFI_PARA_BLOCK_(\d+)\]\]/);
    if (match && typeof match.index === 'number') {
      const idx = parseInt(match[1], 10);
      const tokenStart = el.startIndex + match.index;
      anchorPositions.set(idx, {
        startIndex: tokenStart,
        endIndex: tokenStart + match[0].length,
        tokenLen: match[0].length,
      });
    }
  }

  // 4. BatchUpdate #2 — Apply table styles first, then populate text in strict DESCENDING startIndex order
  const styleRequests: Record<string, unknown>[] = [];
  const indexedContentOps: Array<{ sortIndex: number; requests: Record<string, unknown>[] }> = [];

  tableSpecs.forEach((spec, tIdx) => {
    const tableEl = tableElements[tIdx];
    if (!tableEl?.table) return;
    const tableStartIndex: number = tableEl.startIndex;

    if (spec.columnWidthsPt) {
      spec.columnWidthsPt.forEach((widthPt, colIdx) => {
        styleRequests.push({
          updateTableColumnProperties: {
            tableStartLocation: { index: tableStartIndex },
            columnIndices: [colIdx],
            tableColumnProperties: {
              widthType: 'FIXED_WIDTH',
              width: { magnitude: widthPt, unit: 'PT' },
            },
            fields: 'widthType,width',
          },
        });
      });
    }

    spec.rows.forEach((rowSpec, rIdx) => {
      styleRequests.push({
        updateTableRowStyle: {
          tableStartLocation: { index: tableStartIndex },
          rowIndices: [rIdx],
          tableRowStyle: {
            tableHeader: Boolean(spec.hasHeaderRow && rIdx === 0),
            preventOverflow: true,
          },
          fields: 'tableHeader,preventOverflow',
        },
      });

      const remoteRow = tableEl.table.tableRows?.[rIdx];
      if (!remoteRow) return;

      rowSpec.forEach((cellSpec, cIdx) => {
        const remoteCell = remoteRow.tableCells?.[cIdx];
        if (!remoteCell) return;

        const pad = cellSpec.paddingPt ?? 6;
        const cellStyle: Record<string, unknown> = {
          paddingTop: { magnitude: pad, unit: 'PT' },
          paddingBottom: { magnitude: pad, unit: 'PT' },
          paddingLeft: { magnitude: pad, unit: 'PT' },
          paddingRight: { magnitude: pad, unit: 'PT' },
          contentAlignment: cellSpec.contentAlignment ?? 'TOP',
          borderTop: cellSpec.borderTopHex
            ? makeBorder(cellSpec.borderTopHex, cellSpec.borderTopPt ?? 1)
            : makeNoBorder(),
          borderBottom: cellSpec.borderBottomHex
            ? makeBorder(cellSpec.borderBottomHex, cellSpec.borderBottomPt ?? 1)
            : makeNoBorder(),
          borderLeft: cellSpec.borderLeftHex
            ? makeBorder(cellSpec.borderLeftHex, 0.75)
            : makeNoBorder(),
          borderRight: cellSpec.borderRightHex
            ? makeBorder(cellSpec.borderRightHex, 0.75)
            : makeNoBorder(),
        };
        const cellFields = [
          'paddingTop',
          'paddingBottom',
          'paddingLeft',
          'paddingRight',
          'contentAlignment',
          'borderTop',
          'borderBottom',
          'borderLeft',
          'borderRight',
        ];

        if (cellSpec.bgHex) {
          cellStyle.backgroundColor = makeColorStyle(cellSpec.bgHex);
          cellFields.push('backgroundColor');
        }

        styleRequests.push({
          updateTableCellStyle: {
            tableRange: {
              tableCellLocation: {
                tableStartLocation: { index: tableStartIndex },
                rowIndex: rIdx,
                columnIndex: cIdx,
              },
              rowSpan: 1,
              columnSpan: 1,
            },
            tableCellStyle: cellStyle,
            fields: cellFields.join(','),
          },
        });

        const cellStartIndex: number | undefined = remoteCell.content?.[0]?.startIndex;
        if (typeof cellStartIndex === 'number' && cellSpec.paragraphs.length > 0) {
          indexedContentOps.push({
            sortIndex: cellStartIndex,
            requests: buildTextRequestsForParagraphs(cellStartIndex, cellSpec.paragraphs),
          });
        }
      });
    });
  });

  paraBlockSpecs.forEach((spec, idx) => {
    const pos = anchorPositions.get(idx);
    if (!pos) return;
    const ops: Record<string, unknown>[] = [
      {
        deleteContentRange: {
          range: {
            startIndex: pos.startIndex,
            endIndex: pos.startIndex + pos.tokenLen,
          },
        },
      },
      ...buildTextRequestsForParagraphs(pos.startIndex, spec.paragraphs),
    ];
    indexedContentOps.push({
      sortIndex: pos.startIndex,
      requests: ops,
    });
  });

  indexedContentOps.sort((a, b) => b.sortIndex - a.sortIndex);

  const finalRequests: Record<string, unknown>[] = [...styleRequests];
  for (const op of indexedContentOps) {
    finalRequests.push(...op.requests);
  }

  if (headerId) {
    const topicsLine = pkg.metadata.topics.map((t) => `${t.topic_name} | ${t.sub_skill}`).join('   ·   ');
    finalRequests.push(
      ...buildTextRequestsForParagraphs(
        0,
        [
          {
            segments: [
              { text: `${pkg.metadata.age_group}   |   `, bold: true, fontSizePt: 8.5, colorHex: pkg.metadata.theme_styling.age_badge_hex },
              { text: `${topicsLine}   —   `, fontSizePt: 8.5, colorHex: SFI_TEXT_MUTED },
              { text: pkg.metadata.title, bold: true, fontSizePt: 8.5, colorHex: SFI_BLUE },
            ],
            alignment: 'END',
            borderBottomHex: SFI_CYAN,
            borderBottomPt: 1.5,
            lineSpacingPct: 115,
          },
        ],
        headerId
      )
    );
  }

  if (footerId) {
    finalRequests.push(
      ...buildTextRequestsForParagraphs(
        0,
        [
          {
            segments: [
              { text: 'intel.', bold: true, fontSizePt: 10, weight: 700, colorHex: SFI_BLUE },
              { text: `     ${footerDocTypeLabel} · ${pkg.metadata.title}     `, fontSizePt: 8, colorHex: SFI_TEXT_MUTED },
              { text: '© Intel Corporation', fontSizePt: 8, colorHex: SFI_TEXT_MUTED },
            ],
            alignment: 'CENTER',
            borderTopHex: SFI_CYAN,
            borderTopPt: 1.5,
            lineSpacingPct: 115,
          },
        ],
        footerId
      )
    );
  }

  const populateRes = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests: finalRequests }),
  });

  if (!populateRes.ok) {
    const errText = await populateRes.text();
    throw new Error(`Dokumen terbuat tetapi gagal menerapkan gaya SFI (${populateRes.status}): ${errText.slice(0, 240)}`);
  }

  return {
    id: documentId,
    title: docTitle,
    url: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}

/**
 * Pushes the Educator Guide to a brand-new Google Doc with exact Intel® SFI A4 document standards.
 */
export async function pushEducatorGuideToGoogleDocs(
  pkg: SfiModulePackageV2,
  accessToken: string
): Promise<{ id: string; title: string; url: string }> {
  return pushSfiBlocksToGoogleDoc({
    pkg,
    docTitle: `Panduan Pendidik Intel SFI - ${pkg.metadata.title} (${pkg.metadata.age_group})`,
    footerDocTypeLabel: 'Panduan Pendidik',
    blocks: buildEducatorGuideBlocks(pkg),
    accessToken,
  });
}

/**
 * Pushes the Age-Adapted Student Worksheet (LKPD) to a separate Google Doc with Intel® SFI A4 standards.
 */
export async function pushStudentWorksheetToGoogleDocs(
  pkg: SfiModulePackageV2,
  accessToken: string
): Promise<{ id: string; title: string; url: string }> {
  return pushSfiBlocksToGoogleDoc({
    pkg,
    docTitle: `LKPD Siswa Intel SFI - ${pkg.metadata.title} (${pkg.metadata.age_group})`,
    footerDocTypeLabel: 'LKPD Siswa',
    blocks: buildStudentWorksheetBlocks(pkg),
    accessToken,
  });
}

