package com.pestcare.booking;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "booking_photos")
@Getter
@Setter
public class BookingPhoto {

    public enum Kind { BEFORE, AFTER }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "booking_id")
    private Long bookingId;

    private String storageKey;

    @Enumerated(EnumType.STRING)
    private Kind kind;

    private LocalDateTime createdAt = LocalDateTime.now();
}
