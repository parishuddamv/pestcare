package com.pestcare.booking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BookingPhotoRepository extends JpaRepository<BookingPhoto, Long> {

    List<BookingPhoto> findByBookingIdOrderByCreatedAtAsc(Long bookingId);
}
