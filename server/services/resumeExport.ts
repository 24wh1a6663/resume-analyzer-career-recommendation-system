import PDFDocument from 'pdfkit';
import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

export type ResumeTemplateId = 'classic' | 'modern' | 'compact';

export interface ExportableResumeContent {
  template?: ResumeTemplateId;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  targetRole?: string;
  summary: string;
  skills: string[];
  experience: string[];
  projects: string[];
  achievements?: string[];
  education: string[];
  certifications: string[];
}

export async function generatePdfBuffer(data: ExportableResumeContent): Promise<Buffer> {
  const template: ResumeTemplateId = data.template ?? 'classic';
  const margin = template === 'compact' ? 36 : 48;
  const accentColor = template === 'modern' ? '#4F46E5' : template === 'compact' ? '#0F172A' : '#1E40AF';
  const bodySize = template === 'compact' ? 9.2 : 10;
  const achievements = data.achievements ?? [];

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin, size: 'LETTER' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (template === 'modern') {
      doc.rect(0, 0, doc.page.width, 8).fill(accentColor);
      doc.moveDown(0.3);
    }

    const headerAlign = template === 'classic' ? 'center' : 'left';
    doc
      .font(template === 'classic' ? 'Times-Bold' : 'Helvetica-Bold')
      .fontSize(template === 'compact' ? 17 : 20)
      .fillColor('#0F172A')
      .text(data.fullName || 'Candidate Resume', { align: headerAlign });

    if (data.targetRole) {
      doc
        .font(template === 'classic' ? 'Times-Roman' : 'Helvetica-Bold')
        .fontSize(template === 'compact' ? 10 : 11)
        .fillColor(accentColor)
        .text(data.targetRole, { align: headerAlign });
    }

    const contactParts = [data.email, data.phone, data.location].filter(Boolean);
    if (contactParts.length > 0) {
      doc.moveDown(0.25);
      doc
        .font(template === 'classic' ? 'Times-Roman' : 'Helvetica')
        .fontSize(9.2)
        .fillColor('#475569')
        .text(contactParts.join('  ·  '), { align: headerAlign });
    }

    const rightEdge = doc.page.width - margin;
    const addSection = (title: string) => {
      doc.moveDown(template === 'compact' ? 0.55 : 0.85);
      doc
        .font(template === 'classic' ? 'Times-Bold' : 'Helvetica-Bold')
        .fontSize(template === 'compact' ? 10 : 11)
        .fillColor(template === 'modern' ? accentColor : '#0F172A')
        .text(title.toUpperCase());
      doc
        .moveTo(margin, doc.y + 2)
        .lineTo(rightEdge, doc.y + 2)
        .lineWidth(template === 'modern' ? 1.1 : 0.75)
        .strokeColor(template === 'modern' ? '#C7D2FE' : '#CBD5E1')
        .stroke();
      doc.moveDown(template === 'compact' ? 0.28 : 0.4);
    };

    const bodyFont = template === 'classic' ? 'Times-Roman' : 'Helvetica';

    if (data.summary) {
      addSection('Professional Summary');
      doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(data.summary, { lineGap: template === 'compact' ? 2 : 3 });
    }

    if (data.skills.length > 0) {
      addSection('Technical & Core Skills');
      doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(data.skills.join('  ·  '), { lineGap: template === 'compact' ? 2 : 3 });
    }

    if (data.experience.length > 0) {
      addSection('Experience');
      for (const item of data.experience) {
        doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(`• ${item}`, { lineGap: 2 });
        doc.moveDown(template === 'compact' ? 0.1 : 0.2);
      }
    }

    if (data.projects.length > 0) {
      addSection('Projects');
      for (const proj of data.projects) {
        doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(`• ${proj}`, { lineGap: 2 });
        doc.moveDown(template === 'compact' ? 0.1 : 0.2);
      }
    }

    if (achievements.length > 0) {
      addSection('Achievements');
      for (const ach of achievements) {
        doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(`• ${ach}`, { lineGap: 2 });
        doc.moveDown(template === 'compact' ? 0.1 : 0.15);
      }
    }

    if (data.education.length > 0) {
      addSection('Education');
      for (const edu of data.education) {
        doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(`• ${edu}`, { lineGap: 2 });
      }
    }

    if (data.certifications.length > 0) {
      addSection('Certifications');
      for (const cert of data.certifications) {
        doc.font(bodyFont).fontSize(bodySize).fillColor('#1E293B').text(`• ${cert}`, { lineGap: 2 });
      }
    }

    doc.end();
  });
}

export async function generateDocxBuffer(data: ExportableResumeContent): Promise<Buffer> {
  const template: ResumeTemplateId = data.template ?? 'classic';
  const accentHex = template === 'modern' ? '4F46E5' : template === 'compact' ? '0F172A' : '1E40AF';
  const font = template === 'classic' ? 'Georgia' : 'Calibri';
  const bodySize = template === 'compact' ? 19 : 20;
  const achievements = data.achievements ?? [];
  const headerAlign = template === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT;

  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: headerAlign,
      children: [new TextRun({ text: data.fullName || 'Candidate Resume', bold: true, size: template === 'compact' ? 28 : 32, font })],
    }),
  ];

  if (data.targetRole) {
    children.push(
      new Paragraph({
        alignment: headerAlign,
        children: [new TextRun({ text: data.targetRole, color: accentHex, bold: template === 'modern', size: 22, font })],
      })
    );
  }

  const contactLine = [data.email, data.phone, data.location].filter(Boolean).join(' · ');
  if (contactLine) {
    children.push(
      new Paragraph({
        alignment: headerAlign,
        spacing: { after: 120 },
        children: [new TextRun({ text: contactLine, color: '475569', size: 18, font })],
      })
    );
  }

  const addHeading = (heading: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: template === 'compact' ? 160 : 240, after: 80 },
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: template === 'modern' ? 8 : 4,
            color: template === 'modern' ? 'C7D2FE' : 'CBD5E1',
          },
        },
        children: [
          new TextRun({
            text: heading.toUpperCase(),
            bold: true,
            size: 21,
            color: template === 'modern' ? accentHex : '0F172A',
            font,
          }),
        ],
      })
    );
  };

  if (data.summary) {
    addHeading('Professional Summary');
    children.push(new Paragraph({ children: [new TextRun({ text: data.summary, size: bodySize, font })] }));
  }

  if (data.skills.length > 0) {
    addHeading('Skills');
    children.push(new Paragraph({ children: [new TextRun({ text: data.skills.join(' · '), size: bodySize, font })] }));
  }

  if (data.experience.length > 0) {
    addHeading('Experience');
    for (const item of data.experience) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: item, size: bodySize, font })] }));
    }
  }

  if (data.projects.length > 0) {
    addHeading('Projects');
    for (const proj of data.projects) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: proj, size: bodySize, font })] }));
    }
  }

  if (achievements.length > 0) {
    addHeading('Achievements');
    for (const ach of achievements) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: ach, size: bodySize, font })] }));
    }
  }

  if (data.education.length > 0) {
    addHeading('Education');
    for (const edu of data.education) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: edu, size: bodySize, font })] }));
    }
  }

  if (data.certifications.length > 0) {
    addHeading('Certifications');
    for (const cert of data.certifications) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: cert, size: bodySize, font })] }));
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}
