package com.pestcare.invoice;

import com.pestcare.amc.AmcContract;
import com.pestcare.booking.Booking;
import com.pestcare.common.Codes;
import com.pestcare.config.AppProperties;
import com.pestcare.user.Address;
import com.pestcare.user.User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

@Service
public class InvoiceService {

    private final InvoiceRepository invoices;
    private final AppProperties props;

    public InvoiceService(InvoiceRepository invoices, AppProperties props) {
        this.invoices = invoices;
        this.props = props;
    }

    /** Creates the invoice for a paid booking. Safe to call twice: returns the existing invoice. */
    @Transactional
    public Invoice forBooking(Booking b) {
        return invoices.findByBookingId(b.getId()).orElseGet(() -> {
            Invoice inv = base(b.getCustomer(), b.getAddress(), null, b.getSubtotal(), b.getGstAmount());
            inv.setBookingId(b.getId());
            inv.setDescription(b.getService().getName() + " - " + b.getPropertyType().name().replace('_', ' ')
                    + sizeLabel(b.getBhk(), b.getAreaSqft()) + " (Booking " + b.getBookingNo() + ")");
            return invoices.save(inv);
        });
    }

    @Transactional
    public Invoice forContract(AmcContract c) {
        return invoices.findByContractId(c.getId()).orElseGet(() -> {
            Invoice inv = base(c.getCustomer(), c.getAddress(), c, c.getContractValue(), c.getGstAmount());
            inv.setContractId(c.getId());
            inv.setDescription("Annual Maintenance Contract " + c.getContractNo() + ": " + c.getService().getName()
                    + ", " + c.getFrequency().getVisitsPerYear() + " visits, " + c.getStartDate() + " to " + c.getEndDate());
            return invoices.save(inv);
        });
    }

    private Invoice base(User customer, Address address, AmcContract contract, BigDecimal taxable, BigDecimal gst) {
        LocalDate today = Codes.today();
        String fy = Codes.financialYear(today);
        int seq = invoices.maxSequence(fy) + 1;

        Invoice inv = new Invoice();
        inv.setFinancialYear(fy);
        inv.setSequenceNo(seq);
        inv.setInvoiceNo(props.company().invoicePrefix() + "/" + fy + "/" + String.format("%05d", seq));
        inv.setInvoiceDate(today);
        inv.setCustomerId(customer.getId());

        String businessName = contract != null && contract.getBusinessName() != null
                ? contract.getBusinessName() : customer.getBusinessName();
        String gstin = contract != null && contract.getGstin() != null ? contract.getGstin() : customer.getGstin();
        inv.setCustomerName(businessName != null && !businessName.isBlank() ? businessName : customer.getName());
        inv.setCustomerGstin(gstin);
        inv.setBillingAddress(address.singleLine());
        inv.setPlaceOfSupply(address.getState());

        inv.setTaxableAmount(taxable);
        // Intra-state supply: CGST + SGST split equally. Inter-state: IGST.
        if (address.getState().equalsIgnoreCase(props.company().state())) {
            BigDecimal half = gst.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            inv.setCgst(half);
            inv.setSgst(gst.subtract(half));
            inv.setIgst(BigDecimal.ZERO);
        } else {
            inv.setCgst(BigDecimal.ZERO);
            inv.setSgst(BigDecimal.ZERO);
            inv.setIgst(gst);
        }
        inv.setTotalAmount(taxable.add(gst));
        return inv;
    }

    private static String sizeLabel(Integer bhk, Integer area) {
        if (bhk != null) return ", " + bhk + " BHK";
        if (area != null) return ", " + area + " sq ft";
        return "";
    }
}
