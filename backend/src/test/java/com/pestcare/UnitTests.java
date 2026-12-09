package com.pestcare;

import com.pestcare.catalog.PricingService;
import com.pestcare.catalog.ServiceItem;
import com.pestcare.common.ApiException;
import com.pestcare.common.Codes;
import com.pestcare.invoice.AmountInWords;
import com.pestcare.user.AuthService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UnitTests {

    private final PricingService pricing = new PricingService();

    private static ServiceItem service(ServiceItem.PricingUnit unit, String base, String perUnit) {
        ServiceItem s = new ServiceItem();
        s.setPricingUnit(unit);
        s.setBasePrice(new BigDecimal(base));
        s.setUnitPrice(new BigDecimal(perUnit));
        s.setGstRate(new BigDecimal("18"));
        return s;
    }

    @Test
    void perBhkPricingAddsUnitPriceForEachExtraBhk() {
        var q = pricing.quote(service(ServiceItem.PricingUnit.PER_BHK, "999", "300"), 3, null);
        assertThat(q.subtotal()).isEqualByComparingTo("1599");
        assertThat(q.gstAmount()).isEqualByComparingTo("287.82");
        assertThat(q.total()).isEqualByComparingTo("1886.82");
    }

    @Test
    void perSqftPricingAppliesMinimumCharge() {
        ServiceItem s = service(ServiceItem.PricingUnit.PER_SQFT, "2500", "1.20");
        assertThat(pricing.quote(s, null, 1000).subtotal()).isEqualByComparingTo("2500");
        assertThat(pricing.quote(s, null, 5000).subtotal()).isEqualByComparingTo("6000");
    }

    @Test
    void perBhkPricingRequiresBhk() {
        assertThatThrownBy(() -> pricing.quote(service(ServiceItem.PricingUnit.PER_BHK, "999", "300"), null, null))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void amcQuoteAppliesDiscountOverAllVisits() {
        // 4 quarterly visits x 2500 = 10000, less 15% = 8500
        var q = pricing.amcQuote(service(ServiceItem.PricingUnit.PER_SQFT, "2500", "1.20"), null, 1000, 4);
        assertThat(q.subtotal()).isEqualByComparingTo("8500");
        assertThat(q.total()).isEqualByComparingTo("10030");
    }

    @Test
    void financialYearRunsAprilToMarch() {
        assertThat(Codes.financialYear(LocalDate.of(2026, 12, 9))).isEqualTo("2026-27");
        assertThat(Codes.financialYear(LocalDate.of(2027, 3, 31))).isEqualTo("2026-27");
        assertThat(Codes.financialYear(LocalDate.of(2027, 4, 1))).isEqualTo("2027-28");
    }

    @Test
    void amountInWordsUsesLakhsAndCrores() {
        assertThat(AmountInWords.rupees(new BigDecimal("1886.82")))
                .isEqualTo("Rupees One Thousand Eight Hundred Eighty Six and Eighty Two Paise Only");
        assertThat(AmountInWords.rupees(new BigDecimal("12345678")))
                .isEqualTo("Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only");
    }

    @Test
    void phoneNumbersAreNormalised() {
        assertThat(AuthService.normalise("+91 98450 12345")).isEqualTo("9845012345");
        assertThat(AuthService.normalise("09845012345")).isEqualTo("9845012345");
        assertThatThrownBy(() -> AuthService.normalise("12345")).isInstanceOf(ApiException.class);
    }
}
