package com.pestcare.invoice;

import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.pestcare.config.AppProperties;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Renders a GST tax invoice (Rule 46, CGST Rules) as an A4 PDF. */
@Component
public class InvoicePdf {

    private static final Font TITLE = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16);
    private static final Font BOLD = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9);
    private static final Font NORMAL = FontFactory.getFont(FontFactory.HELVETICA, 9);
    private static final Font SMALL = FontFactory.getFont(FontFactory.HELVETICA, 7, Color.DARK_GRAY);
    private static final Color HEADER_BG = new Color(232, 235, 240); // brand navy, light tint
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    private final AppProperties props;

    public InvoicePdf(AppProperties props) {
        this.props = props;
    }

    public byte[] render(Invoice inv) {
        AppProperties.Company co = props.company();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 36, 36, 36, 36);
        PdfWriter.getInstance(doc, out);
        doc.open();

        Paragraph title = new Paragraph("TAX INVOICE", TITLE);
        title.setAlignment(Element.ALIGN_CENTER);
        doc.add(title);
        doc.add(new Paragraph(" ", SMALL));

        // Supplier and invoice details
        PdfPTable head = new PdfPTable(new float[]{3, 2});
        head.setWidthPercentage(100);
        head.addCell(box(lines(
                new Phrase(co.name() + "\n", BOLD),
                new Phrase(co.address() + "\n", NORMAL),
                new Phrase("GSTIN: " + co.gstin() + "   State: " + co.state() + " (" + co.stateCode() + ")\n", NORMAL),
                new Phrase("Phone: " + co.phone() + "   Email: " + co.email(), NORMAL))));
        head.addCell(box(lines(
                new Phrase("Invoice No: ", BOLD), new Phrase(inv.getInvoiceNo() + "\n", NORMAL),
                new Phrase("Invoice Date: ", BOLD), new Phrase(inv.getInvoiceDate().format(DATE) + "\n", NORMAL),
                new Phrase("Place of Supply: ", BOLD), new Phrase(inv.getPlaceOfSupply() + "\n", NORMAL),
                new Phrase("Reverse Charge: ", BOLD), new Phrase("No", NORMAL))));
        doc.add(head);

        // Recipient
        PdfPTable billTo = new PdfPTable(1);
        billTo.setWidthPercentage(100);
        billTo.addCell(box(lines(
                new Phrase("Bill To\n", BOLD),
                new Phrase(inv.getCustomerName() + "\n", NORMAL),
                new Phrase(inv.getBillingAddress() + "\n", NORMAL),
                new Phrase(inv.getCustomerGstin() != null ? "GSTIN: " + inv.getCustomerGstin() : "Unregistered", NORMAL))));
        doc.add(billTo);
        doc.add(new Paragraph(" ", SMALL));

        // Line items
        boolean intra = inv.getIgst().signum() == 0;
        PdfPTable items = intra
                ? new PdfPTable(new float[]{0.5f, 5, 1.2f, 1.6f, 1.4f, 1.4f, 1.6f})
                : new PdfPTable(new float[]{0.5f, 5, 1.2f, 1.6f, 1.6f, 1.6f});
        items.setWidthPercentage(100);
        header(items, "#");
        header(items, "Description of Service");
        header(items, "SAC");
        header(items, "Taxable Value");
        if (intra) {
            header(items, "CGST");
            header(items, "SGST");
        } else {
            header(items, "IGST");
        }
        header(items, "Amount");

        items.addCell(cell("1", Element.ALIGN_CENTER));
        items.addCell(cell(inv.getDescription(), Element.ALIGN_LEFT));
        items.addCell(cell(co.sacCode(), Element.ALIGN_CENTER));
        items.addCell(cell(money(inv.getTaxableAmount()), Element.ALIGN_RIGHT));
        if (intra) {
            items.addCell(cell(money(inv.getCgst()) + "\n(" + rate(inv, inv.getCgst()) + "%)", Element.ALIGN_RIGHT));
            items.addCell(cell(money(inv.getSgst()) + "\n(" + rate(inv, inv.getSgst()) + "%)", Element.ALIGN_RIGHT));
        } else {
            items.addCell(cell(money(inv.getIgst()) + "\n(" + rate(inv, inv.getIgst()) + "%)", Element.ALIGN_RIGHT));
        }
        items.addCell(cell(money(inv.getTotalAmount()), Element.ALIGN_RIGHT));

        PdfPCell totalLabel = new PdfPCell(new Phrase("Total", BOLD));
        totalLabel.setColspan(intra ? 6 : 5);
        totalLabel.setHorizontalAlignment(Element.ALIGN_RIGHT);
        totalLabel.setPadding(5);
        items.addCell(totalLabel);
        PdfPCell totalValue = new PdfPCell(new Phrase("Rs. " + money(inv.getTotalAmount()), BOLD));
        totalValue.setHorizontalAlignment(Element.ALIGN_RIGHT);
        totalValue.setPadding(5);
        items.addCell(totalValue);
        doc.add(items);

        doc.add(new Paragraph("Amount in words: " + AmountInWords.rupees(inv.getTotalAmount()), BOLD));
        doc.add(new Paragraph(" ", SMALL));
        doc.add(new Paragraph("Terms: Service warranty is valid as per the service booked, subject to the customer "
                + "following the advised precautions. Re-treatment within warranty is free of charge.", SMALL));
        doc.add(new Paragraph(" ", NORMAL));

        Paragraph sign = new Paragraph("For " + co.name() + "\n\n\nAuthorised Signatory", NORMAL);
        sign.setAlignment(Element.ALIGN_RIGHT);
        doc.add(sign);
        doc.add(new Paragraph("This is a computer-generated invoice.", SMALL));

        doc.close();
        return out.toByteArray();
    }

    private static String rate(Invoice inv, BigDecimal tax) {
        if (inv.getTaxableAmount().signum() == 0) return "0";
        return tax.multiply(BigDecimal.valueOf(100))
                .divide(inv.getTaxableAmount(), 0, java.math.RoundingMode.HALF_UP).toPlainString();
    }

    private static String money(BigDecimal v) {
        NumberFormat f = NumberFormat.getNumberInstance(Locale.forLanguageTag("en-IN"));
        f.setMinimumFractionDigits(2);
        f.setMaximumFractionDigits(2);
        return f.format(v);
    }

    private static Paragraph lines(Phrase... phrases) {
        Paragraph p = new Paragraph();
        for (Phrase ph : phrases) p.add(ph);
        p.setLeading(12);
        return p;
    }

    private static PdfPCell box(Paragraph p) {
        PdfPCell c = new PdfPCell();
        c.addElement(p);
        c.setPadding(6);
        return c;
    }

    private static void header(PdfPTable t, String text) {
        PdfPCell c = new PdfPCell(new Phrase(text, BOLD));
        c.setBackgroundColor(HEADER_BG);
        c.setHorizontalAlignment(Element.ALIGN_CENTER);
        c.setPadding(5);
        t.addCell(c);
    }

    private static PdfPCell cell(String text, int align) {
        PdfPCell c = new PdfPCell(new Phrase(text, NORMAL));
        c.setHorizontalAlignment(align);
        c.setPadding(5);
        return c;
    }
}
