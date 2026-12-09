package com.pestcare.booking;

public enum PaymentStatus {
    PENDING,
    PAID,
    /** AMC visit: already paid for by the contract. */
    COVERED,
    REFUND_PENDING,
    REFUNDED
}
