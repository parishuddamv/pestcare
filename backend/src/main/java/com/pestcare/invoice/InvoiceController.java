package com.pestcare.invoice;

import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.config.AuthUser;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

@RestController
public class InvoiceController {

    private final InvoiceRepository invoices;
    private final InvoicePdf pdf;
    private final com.pestcare.user.AccessService access;

    public InvoiceController(InvoiceRepository invoices, InvoicePdf pdf, com.pestcare.user.AccessService access) {
        this.invoices = invoices;
        this.pdf = pdf;
        this.access = access;
    }

    @GetMapping("/api/invoices/mine")
    public List<Invoice> mine() {
        return invoices.findByCustomerIdOrderByInvoiceDateDesc(AuthUser.current().id());
    }

    @GetMapping("/api/invoices/{id}/pdf")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> download(@PathVariable Long id) {
        Invoice inv = invoices.findById(id).orElseThrow(() -> ApiException.notFound("Invoice"));
        AuthUser me = AuthUser.current();
        if (!me.isOffice() && !inv.getCustomerId().equals(me.id()) && !access.sameBusinessAccount(me, inv.getCustomerId())) {
            throw ApiException.forbidden();
        }
        String filename = inv.getInvoiceNo().replace('/', '-') + ".pdf";
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(pdf.render(inv));
    }

    @GetMapping("/api/admin/invoices")
    public List<Invoice> list(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        LocalDate f = from != null ? from : Codes.today().withDayOfMonth(1);
        LocalDate t = to != null ? to : Codes.today();
        return invoices.findByInvoiceDateBetweenOrderByInvoiceDateAscSequenceNoAsc(f, t);
    }

    /** CSV your accountant can use for GSTR-1 filing. */
    @GetMapping("/api/admin/invoices/export.csv")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        StringBuilder sb = new StringBuilder(
                "Invoice No,Invoice Date,Customer,Customer GSTIN,Place of Supply,Taxable Value,CGST,SGST,IGST,Total\n");
        for (Invoice i : invoices.findByInvoiceDateBetweenOrderByInvoiceDateAscSequenceNoAsc(from, to)) {
            sb.append(csv(i.getInvoiceNo())).append(',')
                    .append(i.getInvoiceDate()).append(',')
                    .append(csv(i.getCustomerName())).append(',')
                    .append(csv(i.getCustomerGstin() == null ? "" : i.getCustomerGstin())).append(',')
                    .append(csv(i.getPlaceOfSupply())).append(',')
                    .append(i.getTaxableAmount()).append(',')
                    .append(i.getCgst()).append(',')
                    .append(i.getSgst()).append(',')
                    .append(i.getIgst()).append(',')
                    .append(i.getTotalAmount()).append('\n');
        }
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("invoices_" + from + "_" + to + ".csv").build().toString())
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static String csv(String v) {
        String safe = v.replace("\"", "\"\"");
        // Neutralise spreadsheet formula injection
        if (!safe.isEmpty() && "=+-@".indexOf(safe.charAt(0)) >= 0) safe = "'" + safe;
        return "\"" + safe + "\"";
    }
}
