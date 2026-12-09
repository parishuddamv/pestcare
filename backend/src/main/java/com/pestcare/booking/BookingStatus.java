package com.pestcare.booking;

public enum BookingStatus {
    /** Online payment chosen and not yet completed. */
    PENDING_PAYMENT,
    /** Ready for dispatch, waiting for a technician. */
    CONFIRMED,
    ASSIGNED,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED
}
