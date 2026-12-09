package com.pestcare.enquiry;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** A lead from the website: the contact form or a "Book Inspection" request. */
@Entity
@Table(name = "enquiries")
@Getter
@Setter
public class Enquiry {

    public enum Source { CONTACT, INSPECTION }

    public enum Status { NEW, CONTACTED, CONVERTED, CLOSED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String reference;
    private String name;
    private String phone;
    private String city;
    private String pestType;
    private String message;

    @Enumerated(EnumType.STRING)
    private Source source;

    private LocalDate preferredDate;

    @Enumerated(EnumType.STRING)
    private Status status = Status.NEW;

    private String adminNotes;
    private LocalDateTime createdAt = LocalDateTime.now();
}
