package com.pestcare.catalog;

import com.pestcare.common.ApiException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
public class PricingService {

    /** AMC contracts get this discount on the sum of individual visit prices. */
    public static final BigDecimal AMC_DISCOUNT = new BigDecimal("0.15");

    public record Quote(BigDecimal subtotal, BigDecimal gstRate, BigDecimal gstAmount, BigDecimal total) {}

    public Quote quote(ServiceItem s, Integer bhk, Integer areaSqft) {
        BigDecimal subtotal = switch (s.getPricingUnit()) {
            case FLAT -> s.getBasePrice();
            case PER_BHK -> {
                if (bhk == null || bhk < 1 || bhk > 10) throw ApiException.badRequest("Choose 1 to 10 BHK");
                yield s.getBasePrice().add(s.getUnitPrice().multiply(BigDecimal.valueOf(bhk - 1L)));
            }
            case PER_SQFT -> {
                if (areaSqft == null || areaSqft < 100 || areaSqft > 1_000_000) {
                    throw ApiException.badRequest("Enter the area in sq ft (minimum 100)");
                }
                yield s.getBasePrice().max(s.getUnitPrice().multiply(BigDecimal.valueOf(areaSqft)));
            }
        };
        return withGst(subtotal, s.getGstRate());
    }

    public Quote withGst(BigDecimal subtotal, BigDecimal gstRate) {
        BigDecimal sub = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal gst = sub.multiply(gstRate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        return new Quote(sub, gstRate, gst, sub.add(gst));
    }

    /** Yearly contract price: per-visit price x visits, less the AMC discount. */
    public Quote amcQuote(ServiceItem s, Integer bhk, Integer areaSqft, int visits) {
        BigDecimal perVisit = quote(s, bhk, areaSqft).subtotal();
        BigDecimal value = perVisit.multiply(BigDecimal.valueOf(visits))
                .multiply(BigDecimal.ONE.subtract(AMC_DISCOUNT));
        return withGst(value, s.getGstRate());
    }
}
