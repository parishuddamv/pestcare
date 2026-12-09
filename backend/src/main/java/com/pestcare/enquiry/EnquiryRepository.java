package com.pestcare.enquiry;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface EnquiryRepository extends JpaRepository<Enquiry, Long> {

    long countByPhoneAndCreatedAtAfter(String phone, LocalDateTime after);

    long countByStatus(Enquiry.Status status);

    List<Enquiry> findTop300ByOrderByCreatedAtDesc();

    List<Enquiry> findTop300ByStatusOrderByCreatedAtDesc(Enquiry.Status status);
}
