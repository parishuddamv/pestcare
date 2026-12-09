package com.pestcare.amc;

import com.pestcare.booking.Booking;
import com.pestcare.booking.BookingStatus;
import com.pestcare.booking.PaymentStatus;
import com.pestcare.catalog.PropertyType;
import com.pestcare.user.UserDtos.AddressDto;
import com.pestcare.user.UserDtos.AddressRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class AmcDtos {

    private AmcDtos() {}

    public record VisitDto(Long bookingId, String bookingNo, Integer visitNo, LocalDate scheduledDate, String timeSlot,
                           BookingStatus status, String technicianName) {}

    public record AmcDto(
            Long id, String contractNo,
            Long customerId, String customerName, String customerPhone, String businessName, String gstin,
            AddressDto address, Long serviceId, String serviceName,
            PropertyType propertyType, Integer bhk, Integer areaSqft,
            VisitFrequency frequency, int visitsPerYear, LocalDate startDate, LocalDate endDate,
            BigDecimal contractValue, BigDecimal gstAmount, BigDecimal totalAmount,
            AmcContract.Status status, PaymentStatus paymentStatus, String notes, LocalDateTime createdAt,
            Long invoiceId, String invoiceNo, long completedVisits, List<VisitDto> visits) {}

    public record QuoteRequest(
            @NotNull Long serviceId,
            @NotNull Long addressId,
            @NotNull PropertyType propertyType,
            Integer bhk,
            Integer areaSqft,
            @NotNull VisitFrequency frequency,
            @NotNull LocalDate startDate,
            @Size(max = 160) String businessName,
            @Pattern(regexp = "^$|^\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", message = "is not a valid GSTIN") String gstin,
            @Size(max = 1000) String notes) {}

    public record AdminCreateRequest(
            @NotBlank String customerPhone,
            @NotBlank @Size(max = 120) String customerName,
            Long addressId,
            @Valid AddressRequest newAddress,
            @NotNull Long serviceId,
            @NotNull PropertyType propertyType,
            Integer bhk,
            Integer areaSqft,
            @NotNull VisitFrequency frequency,
            @NotNull LocalDate startDate,
            @Size(max = 160) String businessName,
            @Pattern(regexp = "^$|^\\d{2}[A-Z]{5}\\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", message = "is not a valid GSTIN") String gstin,
            /** Optional negotiated price before GST. Leave empty to use the standard AMC price. */
            @Positive BigDecimal contractValue,
            @Size(max = 1000) String notes) {}

    public record PriceUpdate(@NotNull @Positive BigDecimal contractValue) {}

    public record ActivateRequest(@NotNull Booking.PaymentMode mode) {}
}
