package com.pestcare.business;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.pestcare.amc.AmcContract;
import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingStatus;
import com.pestcare.config.AppProperties;
import com.pestcare.technician.TechnicianProfile;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** Service certificates that businesses show to food-safety and facility auditors. */
@org.springframework.stereotype.Component
public class CertificatePdf {

    private static final Color NAVY = new Color(24, 49, 83);
    private static final Color ORANGE = new Color(242, 140, 40);
    private static final Font TITLE = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20, NAVY);
    private static final Font SUB = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, ORANGE);
    private static final Font LABEL = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, NAVY);
    private static final Font TEXT = FontFactory.getFont(FontFactory.HELVETICA, 10);
    private static final Font SMALL = FontFactory.getFont(FontFactory.HELVETICA, 8, Color.DARK_GRAY);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy");

    private final AppProperties props;

    public CertificatePdf(AppProperties props) {
        this.props = props;
    }

    public byte[] visit(Booking b, TechnicianProfile tech, List<String> usageLines, byte[] signaturePng) {
        Document doc = start();
        ByteArrayOutputStream out = writer(doc);
        header(doc, "PEST CONTROL SERVICE CERTIFICATE", "Certificate No. " + b.getBookingNo());

        PdfPTable t = table();
        row(t, "Client", clientName(b.getCustomer().displayName(), b.getAddress().getSiteName()));
        row(t, "Premises", b.getAddress().singleLine());
        row(t, "Service", b.getService().getName());
        row(t, "Date of service", b.getScheduledDate().format(DATE) + (b.getCompletedAt() != null
                ? ", completed " + b.getCompletedAt().format(DateTimeFormatter.ofPattern("hh:mm a")) : ""));
        if (b.getContract() != null) row(t, "Annual contract", b.getContract().getContractNo() + ", visit " + b.getVisitNo()
                + " of " + b.getContract().getFrequency().getVisitsPerYear());
        row(t, "Chemicals used", b.getChemicalsUsed() == null ? "-" : b.getChemicalsUsed());
        if (!usageLines.isEmpty()) row(t, "Quantities", String.join("\n", usageLines));
        row(t, "Technician", b.getTechnician() == null ? "-" : b.getTechnician().getName()
                + (tech != null && tech.getLicenseNo() != null ? " (Licence " + tech.getLicenseNo() + ")" : ""));
        if (b.getTechnicianRemarks() != null) row(t, "Remarks", b.getTechnicianRemarks());
        if (b.getService().getWarrantyDays() > 0) {
            row(t, "Valid until", b.getScheduledDate().plusDays(b.getService().getWarrantyDays()).format(DATE) + " (service warranty)");
        }
        add(doc, t);

        if (signaturePng != null) {
            try {
                Image sig = Image.getInstance(signaturePng);
                sig.scaleToFit(160, 60);
                add(doc, new Paragraph("Acknowledged by client:", LABEL));
                add(doc, sig);
            } catch (Exception ignored) {
                // a broken signature image should not block the certificate
            }
        }
        footer(doc, "This certifies that the above premises were treated for pest control on the date shown, "
                + "using government-approved products applied by trained personnel.");
        doc.close();
        return out.toByteArray();
    }

    public byte[] contract(AmcContract c, List<Booking> visits) {
        Document doc = start();
        ByteArrayOutputStream out = writer(doc);
        header(doc, "ANNUAL PEST MANAGEMENT CERTIFICATE", "Contract No. " + c.getContractNo());

        PdfPTable t = table();
        row(t, "Client", clientName(c.getBusinessName() != null ? c.getBusinessName() : c.getCustomer().displayName(), c.getAddress().getSiteName()));
        if (c.getGstin() != null) row(t, "GSTIN", c.getGstin());
        row(t, "Premises", c.getAddress().singleLine());
        row(t, "Service", c.getService().getName());
        row(t, "Frequency", c.getFrequency().getVisitsPerYear() + " visits a year");
        row(t, "Period", c.getStartDate().format(DATE) + " to " + c.getEndDate().format(DATE));
        row(t, "Status", c.getStatus().name());
        add(doc, t);

        add(doc, new Paragraph("Visit schedule", SUB));
        PdfPTable v = new PdfPTable(new float[]{0.6f, 2, 2, 2.4f});
        v.setWidthPercentage(100);
        for (String h : new String[]{"#", "Date", "Status", "Technician"}) {
            PdfPCell cell = new PdfPCell(new Phrase(h, LABEL));
            cell.setBackgroundColor(new Color(232, 235, 240));
            cell.setPadding(5);
            v.addCell(cell);
        }
        for (Booking b : visits) {
            v.addCell(cell(String.valueOf(b.getVisitNo())));
            v.addCell(cell(b.getScheduledDate().format(DATE)));
            v.addCell(cell(b.getStatus() == BookingStatus.COMPLETED ? "Completed" : b.getStatus().name().replace('_', ' ')));
            v.addCell(cell(b.getTechnician() == null ? "-" : b.getTechnician().getName()));
        }
        add(doc, v);
        footer(doc, "This certifies that the above premises are covered by an annual pest management contract "
                + "for the period shown.");
        doc.close();
        return out.toByteArray();
    }

    // ------------------------------------------------------------------ layout helpers

    private Document start() {
        return new Document(PageSize.A4, 48, 48, 48, 48);
    }

    private ByteArrayOutputStream writer(Document doc) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PdfWriter.getInstance(doc, out);
        doc.open();
        return out;
    }

    private void header(Document doc, String title, String sub) {
        AppProperties.Company co = props.company();
        add(doc, new Paragraph(co.name(), FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, NAVY)));
        add(doc, new Paragraph(co.address() + "  |  " + co.phone() + "  |  GSTIN " + co.gstin(), SMALL));
        add(doc, new Paragraph(" ", TEXT));
        Paragraph p = new Paragraph(title, TITLE);
        p.setAlignment(Element.ALIGN_CENTER);
        add(doc, p);
        Paragraph s = new Paragraph(sub, SUB);
        s.setAlignment(Element.ALIGN_CENTER);
        add(doc, s);
        add(doc, new Paragraph(" ", TEXT));
    }

    private void footer(Document doc, String statement) {
        add(doc, new Paragraph(" ", TEXT));
        add(doc, new Paragraph(statement, TEXT));
        add(doc, new Paragraph(" ", TEXT));
        Paragraph sign = new Paragraph("For " + props.company().name() + "\n\n\nAuthorised Signatory", TEXT);
        sign.setAlignment(Element.ALIGN_RIGHT);
        add(doc, sign);
        add(doc, new Paragraph("Computer-generated certificate. Verify by calling " + props.company().phone() + ".", SMALL));
    }

    private static PdfPTable table() {
        PdfPTable t = new PdfPTable(new float[]{1.3f, 3.7f});
        t.setWidthPercentage(100);
        return t;
    }

    private static void row(PdfPTable t, String label, String value) {
        PdfPCell l = new PdfPCell(new Phrase(label, LABEL));
        l.setPadding(6);
        l.setBorderColor(new Color(220, 224, 230));
        PdfPCell v = new PdfPCell(new Phrase(value, TEXT));
        v.setPadding(6);
        v.setBorderColor(new Color(220, 224, 230));
        t.addCell(l);
        t.addCell(v);
    }

    private static PdfPCell cell(String text) {
        PdfPCell c = new PdfPCell(new Phrase(text, TEXT));
        c.setPadding(5);
        return c;
    }

    private static String clientName(String name, String site) {
        return site == null || site.isBlank() ? name : name + " - " + site;
    }

    private static void add(Document doc, Element e) {
        doc.add(e);
    }
}
