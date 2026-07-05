// lib/tailor/export.ts
import { TailoredResume } from '../../types/tailored';
import { Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel } from 'docx';
import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from 'pdf-lib';

// Helper to escape LaTeX characters
export function escapeLatex(str: string): string {
  if (!str) return '';
  return str
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/~/g, '\\textasciitilde{}');
}

/**
 * Generates LaTeX file content as a string
 */
export function generateLatex(resume: TailoredResume): string {
  const parts: string[] = [];

  // Preamble
  parts.push(
    `\\documentclass[letterpaper,10pt]{article}`,
    `\\usepackage[utf8]{inputenc}`,
    `\\usepackage{geometry}`,
    `\\geometry{left=0.75in, top=0.75in, right=0.75in, bottom=0.75in}`,
    `\\usepackage[hidelinks]{hyperref}`,
    `\\usepackage{titlesec}`,
    `\\usepackage{enumitem}`,
    ``,
    `\\titleformat{\\section}{\\large\\bfseries}{}{0em}{}[\\titlerule]`,
    `\\titlespacing*{\\section}{0pt}{10pt}{5pt}`,
    `\\setlist[itemize]{leftmargin=15pt, nosep, topsep=2pt}`,
    ``,
    `\\begin{document}`,
    `\\pagestyle{empty}`,
    ``
  );

  // Header Section
  parts.push(`\\begin{center}`);
  parts.push(`    {\\LARGE \\textbf{${escapeLatex(resume.name)}}} \\\\`);
  parts.push(`    \\vspace{4pt}`);

  const contactParts: string[] = [];
  if (resume.contact.email) contactParts.push(escapeLatex(resume.contact.email));
  if (resume.contact.phone) contactParts.push(escapeLatex(resume.contact.phone));
  if (resume.contact.github) contactParts.push(escapeLatex(resume.contact.github));
  if (resume.contact.linkedin) contactParts.push(escapeLatex(resume.contact.linkedin));
  if (resume.contact.website) contactParts.push(escapeLatex(resume.contact.website));
  if (resume.contact.location) contactParts.push(escapeLatex(resume.contact.location));

  parts.push(`    \\small ${contactParts.join(' $|$ ')}`);
  parts.push(`\\end{center}`);
  parts.push(``);

  // Summary Section
  if (resume.summary) {
    parts.push(`\\section*{Summary}`);
    parts.push(escapeLatex(resume.summary));
    parts.push(``);
  }

  // Skills Section
  if (resume.skills && resume.skills.length > 0) {
    parts.push(`\\section*{Skills}`);
    parts.push(escapeLatex(resume.skills.join(', ')));
    parts.push(``);
  }

  // Experience Section
  if (resume.experience && resume.experience.length > 0) {
    parts.push(`\\section*{Experience}`);
    resume.experience.forEach(exp => {
      const headerLine = `\\noindent \\textbf{${escapeLatex(exp.title)}}` + 
        (exp.company ? ` -- \\textit{${escapeLatex(exp.company)}}` : '') + 
        (exp.dates ? ` \\hfill ${escapeLatex(exp.dates)}` : '');
      
      parts.push(headerLine);
      if (exp.bullets && exp.bullets.length > 0) {
        parts.push(`\\begin{itemize}`);
        exp.bullets.forEach(bullet => {
          parts.push(`    \\item ${escapeLatex(bullet)}`);
        });
        parts.push(`\\end{itemize}`);
      }
      parts.push(`\\vspace{6pt}`);
    });
    parts.push(``);
  }

  // Projects Section
  if (resume.projects && resume.projects.length > 0) {
    parts.push(`\\section*{Projects}`);
    resume.projects.forEach(proj => {
      const headerLine = `\\noindent \\textbf{${escapeLatex(proj.title)}}`;
      parts.push(headerLine);
      if (proj.bullets && proj.bullets.length > 0) {
        parts.push(`\\begin{itemize}`);
        proj.bullets.forEach(bullet => {
          parts.push(`    \\item ${escapeLatex(bullet)}`);
        });
        parts.push(`\\end{itemize}`);
      }
      parts.push(`\\vspace{6pt}`);
    });
    parts.push(``);
  }

  // Education Section
  if (resume.education && resume.education.length > 0) {
    parts.push(`\\section*{Education}`);
    resume.education.forEach(edu => {
      const headerLine = `\\noindent \\textbf{${escapeLatex(edu.degree)}}` + 
        (edu.school ? ` -- \\textit{${escapeLatex(edu.school)}}` : '') + 
        (edu.dates ? ` \\hfill ${escapeLatex(edu.dates)}` : '');
      
      parts.push(headerLine);
      if (edu.details) {
        parts.push(`\\\\ ${escapeLatex(edu.details)}`);
      }
      parts.push(`\\vspace{6pt}`);
    });
  }

  parts.push(`\\end{document}`);

  return parts.join('\n');
}

/**
 * Generates DOCX resume as a binary Buffer
 */
export async function generateDocx(resume: TailoredResume): Promise<Buffer> {
  const children: any[] = [];

  // Name Title
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: resume.name,
          bold: true,
          size: 32, // 16pt
        }),
      ],
    })
  );

  // Contact Info Line
  const contactParts: string[] = [];
  if (resume.contact.email) contactParts.push(resume.contact.email);
  if (resume.contact.phone) contactParts.push(resume.contact.phone);
  if (resume.contact.github) contactParts.push(resume.contact.github);
  if (resume.contact.linkedin) contactParts.push(resume.contact.linkedin);
  if (resume.contact.website) contactParts.push(resume.contact.website);
  if (resume.contact.location) contactParts.push(resume.contact.location);

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: contactParts.join('  |  '),
          size: 18, // 9pt
        }),
      ],
    })
  );

  const addSectionHeader = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 180, after: 80 },
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            size: 24, // 12pt
            color: '1A365D', // Dark blue
          }),
        ],
      })
    );
  };

  // Summary
  if (resume.summary) {
    addSectionHeader('Summary');
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: resume.summary,
            size: 20, // 10pt
          }),
        ],
      })
    );
  }

  // Skills
  if (resume.skills && resume.skills.length > 0) {
    addSectionHeader('Skills');
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: resume.skills.join(', '),
            size: 20,
          }),
        ],
      })
    );
  }

  // Experience
  if (resume.experience && resume.experience.length > 0) {
    addSectionHeader('Experience');
    resume.experience.forEach(exp => {
      const expChildren = [
        new TextRun({ text: exp.title, bold: true, size: 20 }),
      ];
      if (exp.company) {
        expChildren.push(new TextRun({ text: `  •  ${exp.company}`, size: 20 }));
      }
      
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          tabStops: [
            {
              type: 'right' as any,
              position: 9000, // Roughly right margin
            },
          ],
          children: [
            ...expChildren,
            new TextRun({ text: '\t' }), // Tab to push dates to right
            new TextRun({ text: exp.dates || '', size: 20 }),
          ],
        })
      );

      exp.bullets.forEach(bullet => {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 20, after: 20 },
            children: [
              new TextRun({
                text: bullet,
                size: 20,
              }),
            ],
          })
        );
      });
    });
  }

  // Projects
  if (resume.projects && resume.projects.length > 0) {
    addSectionHeader('Projects');
    resume.projects.forEach(proj => {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          children: [
            new TextRun({ text: proj.title, bold: true, size: 20 }),
          ],
        })
      );

      proj.bullets.forEach(bullet => {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { before: 20, after: 20 },
            children: [
              new TextRun({
                text: bullet,
                size: 20,
              }),
            ],
          })
        );
      });
    });
  }

  // Education
  if (resume.education && resume.education.length > 0) {
    addSectionHeader('Education');
    resume.education.forEach(edu => {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          tabStops: [
            {
              type: 'right' as any,
              position: 9000,
            },
          ],
          children: [
            new TextRun({ text: edu.degree, bold: true, size: 20 }),
            new TextRun({ text: edu.school ? `  •  ${edu.school}` : '', size: 20 }),
            new TextRun({ text: '\t' }),
            new TextRun({ text: edu.dates || '', size: 20 }),
          ],
        })
      );

      if (edu.details) {
        children.push(
          new Paragraph({
            spacing: { before: 20, after: 60 },
            children: [
              new TextRun({
                text: edu.details,
                size: 20,
              }),
            ],
          })
        );
      }
    });
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch
              bottom: 1440,
              left: 1440,
              right: 1440,
            },
          },
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return buffer;
}

// Text wrapping utility for pdf-lib
function wrapText(text: string, width: number, font: PDFFont, fontSize: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const lineWithWord = currentLine ? `${currentLine} ${word}` : word;
    const lineWidth = font.widthOfTextAtSize(lineWithWord, fontSize);
    if (lineWidth <= width) {
      currentLine = lineWithWord;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

/**
 * Generates PDF resume as a Uint8Array buffer using pdf-lib
 */
export async function generatePdf(resume: TailoredResume): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  
  // Standard fonts
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Letter: 612 x 792 points
  let page = pdfDoc.addPage([612, 792]);
  let y = 740;
  const leftMargin = 50;
  const rightMargin = 50;
  const usableWidth = 512;

  // Space management
  const ensureSpace = (height: number) => {
    if (y - height < 50) {
      page = pdfDoc.addPage([612, 792]);
      y = 740;
    }
  };

  // 1. Draw Name Header
  ensureSpace(30);
  const nameWidth = fontBold.widthOfTextAtSize(resume.name, 20);
  page.drawText(resume.name, {
    x: 306 - nameWidth / 2,
    y: y - 20,
    size: 20,
    font: fontBold,
  });
  y -= 25;

  // 2. Draw Contact Info Line
  const contactParts: string[] = [];
  if (resume.contact.email) contactParts.push(resume.contact.email);
  if (resume.contact.phone) contactParts.push(resume.contact.phone);
  if (resume.contact.github) contactParts.push(resume.contact.github);
  if (resume.contact.linkedin) contactParts.push(resume.contact.linkedin);
  if (resume.contact.website) contactParts.push(resume.contact.website);
  if (resume.contact.location) contactParts.push(resume.contact.location);

  const contactText = contactParts.join('  |  ');
  const contactWidth = fontRegular.widthOfTextAtSize(contactText, 8.5);
  ensureSpace(15);
  page.drawText(contactText, {
    x: 306 - contactWidth / 2,
    y: y - 10,
    size: 8.5,
    font: fontRegular,
  });
  y -= 25;

  const drawSectionHeader = (title: string) => {
    ensureSpace(30);
    y -= 10;
    page.drawText(title.toUpperCase(), {
      x: leftMargin,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.1, 0.2, 0.4),
    });
    // Underline rule
    page.drawLine({
      start: { x: leftMargin, y: y - 3 },
      end: { x: 612 - rightMargin, y: y - 3 },
      thickness: 0.5,
      color: rgb(0.7, 0.7, 0.7),
    });
    y -= 15;
  };

  // 3. Summary
  if (resume.summary) {
    drawSectionHeader('Summary');
    const lines = wrapText(resume.summary, usableWidth, fontRegular, 9.5);
    lines.forEach(line => {
      ensureSpace(13);
      page.drawText(line, {
        x: leftMargin,
        y,
        size: 9.5,
        font: fontRegular,
      });
      y -= 13;
    });
  }

  // 4. Skills
  if (resume.skills && resume.skills.length > 0) {
    drawSectionHeader('Skills');
    const skillsText = resume.skills.join(', ');
    const lines = wrapText(skillsText, usableWidth, fontRegular, 9.5);
    lines.forEach(line => {
      ensureSpace(13);
      page.drawText(line, {
        x: leftMargin,
        y,
        size: 9.5,
        font: fontRegular,
      });
      y -= 13;
    });
  }

  // 5. Experience
  if (resume.experience && resume.experience.length > 0) {
    drawSectionHeader('Experience');
    resume.experience.forEach(exp => {
      ensureSpace(20);
      y -= 5;
      
      // Title & Company on left
      const titleStr = exp.title + (exp.company ? ` - ${exp.company}` : '');
      page.drawText(titleStr, {
        x: leftMargin,
        y,
        size: 9.5,
        font: fontBold,
      });

      // Dates on right
      if (exp.dates) {
        const datesWidth = fontRegular.widthOfTextAtSize(exp.dates, 9);
        page.drawText(exp.dates, {
          x: 612 - rightMargin - datesWidth,
          y,
          size: 9,
          font: fontRegular,
        });
      }
      y -= 13;

      // Bullets
      exp.bullets.forEach(bullet => {
        // Bullet indent: bullet at 55, text wrapped at usableWidth - 20, starting at 65
        const lines = wrapText(bullet, usableWidth - 15, fontRegular, 9);
        lines.forEach((line, index) => {
          ensureSpace(12);
          if (index === 0) {
            // Draw bullet dot
            page.drawText('\u2022', { x: leftMargin + 5, y, size: 9, font: fontRegular });
          }
          page.drawText(line, { x: leftMargin + 15, y, size: 9, font: fontRegular });
          y -= 12;
        });
      });
    });
  }

  // 6. Projects
  if (resume.projects && resume.projects.length > 0) {
    drawSectionHeader('Projects');
    resume.projects.forEach(proj => {
      ensureSpace(15);
      y -= 5;
      page.drawText(proj.title, {
        x: leftMargin,
        y,
        size: 9.5,
        font: fontBold,
      });
      y -= 13;

      proj.bullets.forEach(bullet => {
        const lines = wrapText(bullet, usableWidth - 15, fontRegular, 9);
        lines.forEach((line, index) => {
          ensureSpace(12);
          if (index === 0) {
            page.drawText('\u2022', { x: leftMargin + 5, y, size: 9, font: fontRegular });
          }
          page.drawText(line, { x: leftMargin + 15, y, size: 9, font: fontRegular });
          y -= 12;
        });
      });
    });
  }

  // 7. Education
  if (resume.education && resume.education.length > 0) {
    drawSectionHeader('Education');
    resume.education.forEach(edu => {
      ensureSpace(15);
      y -= 5;

      const degreeStr = edu.degree + (edu.school ? ` - ${edu.school}` : '');
      page.drawText(degreeStr, {
        x: leftMargin,
        y,
        size: 9.5,
        font: fontBold,
      });

      if (edu.dates) {
        const datesWidth = fontRegular.widthOfTextAtSize(edu.dates, 9);
        page.drawText(edu.dates, {
          x: 612 - rightMargin - datesWidth,
          y,
          size: 9,
          font: fontRegular,
        });
      }
      y -= 12;

      if (edu.details) {
        const lines = wrapText(edu.details, usableWidth, fontRegular, 9);
        lines.forEach(line => {
          ensureSpace(12);
          page.drawText(line, {
            x: leftMargin,
            y,
            size: 9,
            font: fontRegular,
          });
          y -= 12;
        });
      }
    });
  }

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}
