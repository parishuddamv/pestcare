package com.pestcare.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String phone;
    private String email;
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    private Role role;

    /** For commercial customers: shown on GST invoices. */
    private String businessName;
    private String gstin;

    private boolean active = true;
    private LocalDateTime createdAt = LocalDateTime.now();

    public String displayName() {
        return businessName != null && !businessName.isBlank() ? businessName : name;
    }
}
