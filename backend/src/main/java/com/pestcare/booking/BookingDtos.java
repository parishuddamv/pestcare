package com.pestcare.booking;

import com.pestcare.catalog.PropertyType;
import com.pestcare.user.UserDtos.AddressDto;
import com.pestcare.user.UserDtos.AddressRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class BookingDtos {

    private BookingDtos() {}

    public record PhotoDto(Long id, BookingPhoto.Kind kind) {}

    public record BookingDto(
            Long id, String bookingNo,
            Long serviceId, String serviceName, String pestType, int warrantyDays, int durationMinutes,
            Long customerId, String customerName, String customerPhone,
            AddressDto address,
            Long technicianId, String technicianName, String technicianPhone,
            Long contractId, String contractNo, Integer visitNo,
            PropertyType propertyType, Integer bhk, Integer areaSqft,
            LocalDate scheduledDate, String timeSlot,
            BookingStatus status, PaymentStatus paymentStatus, Booking.PaymentMode paymentMode,
            BigDecimal subtotal, BigDecimal gstAmount, BigDecimal totalAmount,
            String customerNotes, String chemicalsUsed, String technicianRemarks, boolean hasSignature,
            List<PhotoDto> photos, Integer rating, String feedback,
            LocalDateTime startedAt, LocalDateTime completedAt, LocalDateTime createdAt,
            Long invoiceId, String invoiceNo, LocalDateTime onTheWayAt, String siteName) {}

    public record CreateBookingRequest(
            @NotNull Long serviceId,
            @NotNull Long addressId,
            @NotNull PropertyType propertyType,
            Integer bhk,
            Integer areaSqft,
            @NotNull LocalDate scheduledDate,
            @NotBlank String timeSlot,
            @Size(max = 1000) String notes,
            /** ONLINE (Razorpay now) or CASH (pay the technician after service). */
            @NotNull Booking.PaymentMode paymentMode) {}

    /** Phone/walk-in booking entered by office staff. */
    public record AdminBookingRequest(
            @NotBlank String customerPhone,
            @NotBlank @Size(max = 120) String customerName,
            Long addressId,
            @Valid AddressRequest newAddress,
            @NotNull Long serviceId,
            @NotNull PropertyType propertyType,
            Integer bhk,
            Integer areaSqft,
            @NotNull LocalDate scheduledDate,
            @NotBlank String timeSlot,
            @Size(max = 1000) String notes) {}

    public record RescheduleRequest(@NotNull LocalDate scheduledDate, @NotBlank String timeSlot) {}

    public record RatingRequest(@NotNull @Min(1) @Max(5) Integer rating, @Size(max = 1000) String feedback) {}

    public record AssignRequest(@NotNull Long technicianId) {}

    public record MarkPaidRequest(@NotNull Booking.PaymentMode mode) {}

    public record CompleteRequest(
            @NotBlank @Size(max = 1000) String chemicalsUsed,
            @Size(max = 1000) String remarks,
            /** PNG data URL from the signature pad. */
            String signatureDataUrl,
            /** Technician collected cash/UPI on site for an unpaid booking. */
            Booking.PaymentMode collectedVia,
            /** Chemicals and baits used, deducted from what the technician was issued. */
            java.util.List<com.pestcare.inventory.InventoryService.UsageLine> usage) {}

    public record TechnicianSuggestion(Long technicianId, String name, String phone, Double distanceKm,
                                       long jobsThatDay, boolean slotConflict, boolean skillMatch, boolean onShift) {}
}
