package com.pestcare.business;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** A company client (restaurant chain, office, apartment association) with one or more sites. */
@Entity
@Table(name = "business_accounts")
@Getter
@Setter
public class BusinessAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String gstin;
    private String billingAddress;
    private LocalDateTime createdAt = LocalDateTime.now();
}
