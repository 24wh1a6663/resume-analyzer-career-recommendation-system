import PDFDocument from 'pdfkit';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

export interface ExportableResumeContent {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  targetRole?: string;
  summary: string;
  skills: string[];
  experience: string[];
  projects: string[];
  education: string[];
  certifications: string[];
}

export async function generatePdfBuffer(data: ExportableResumeContent): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'LETTER' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(20).fillColor('#0F172A').text(data.fullName || 'Candidate Resume');
    if (data.targetRole) {
      doc.font('Helvetica').fontSize(11).fillColor('#1E40AF').text(data.targetRole);
    }
    const contactParts = [data.email, data.phone, data.location].filter(Boolean);
    if (contactParts.length > 0) {
      doc.moveDown(0.3);
      doc.font('Helvetica').fontSize(9.5).fillColor('#475569').text(contactParts.join('  ·  '));
    }

    const addSection = (title: string) => {
      doc.moveDown(0.9);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#0F172A').text(title.toUpperCase());
      doc
        .moveTo(48, doc.y + 2)
        .lineTo(564, doc.y + 2)
        .lineWidth(0.75)
        .strokeColor('#CBD5E1')
        .stroke();
      doc.moveDown(0.4);
    };

    if (data.summary) {
      addSection('Professional Summary');
      doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(data.summary, { lineGap: 3 });
    }

    if (data.skills.length > 0) {
      addSection('Technical & Core Skills');
      doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(data.skills.join('  ·  '), { lineGap: 3 });
    }

    if (data.experience.length > 0) {
      addSection('Experience');
      for (const item of data.experience) {
        doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(`• ${item}`, { lineGap: 2 });
        doc.moveDown(0.2);
      }
    }

    if (data.projects.length > 0) {
      addSection('Projects');
      for (const proj of data.projects) {
        doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(`• ${proj}`, { lineGap: 2 });
        doc.moveDown(0.2);
      }
    }

    if (data.education.length > 0) {
      addSection('Education');
      for (const edu of data.education) {
        doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(`• ${edu}`, { lineGap: 2 });
      }
    }

    if (data.certifications.length > 0) {
      addSection('Certifications');
      for (const cert of data.certifications) {
        doc.font('Helvetica').fontSize(10).fillColor('#1E293B').text(`• ${cert}`, { lineGap: 2 });
      }
    }

    doc.end();
  });
}

export async function generateDocxBuffer(data: ExportableResumeContent): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      children: [new TextRun({ text: data.fullName || 'Candidate Resume', bold: true, size: 32 })],
    }),
  ];

  if (data.targetRole) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: data.targetRole, color: '1E40AF', size: 22 })],
      })
    );
  }

  const contactLine = [data.email, data.phone, data.location].filter(Boolean).join(' · ');
  if (contactLine) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: contactLine, color: '475569', size: 18 })],
      })
    );
  }

  const addHeading = (heading: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 80 },
        children: [new TextRun({ text: heading.toUpperCase(), bold: true, size: 22 })],
      })
    );
  };

  if (data.summary) {
    addHeading('Professional Summary');
    children.push(new Paragraph({ children: [new TextRun({ text: data.summary, size: 20 })] }));
  }

  if (data.skills.length > 0) {
    addHeading('Skills');
    children.push(new Paragraph({ children: [new TextRun({ text: data.skills.join(' · '), size: 20 })] }));
  }

  if (data.experience.length > 0) {
    addHeading('Experience');
    for (const item of data.experience) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: item, size: 20 })] }));
    }
  }

  if (data.projects.length > 0) {
    addHeading('Projects');
    for (const proj of data.projects) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: proj, size: 20 })] }));
    }
  }

  if (data.education.length > 0) {
    addHeading('Education');
    for (const edu of data.education) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: edu, size: 20 })] }));
    }
  }

  if (data.certifications.length > 0) {
    addHeading('Certifications');
    for (const cert of data.certifications) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: cert, size: 20 })] }));
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}
