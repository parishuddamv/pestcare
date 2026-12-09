package com.pestcare.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "otp_codes")
@Getter
@Setter
public class OtpCode {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String phone;
    private String codeHash;
    private LocalDateTime expiresAt;
    private int attempts;
    private boolean used;
    private LocalDateTime createdAt = LocalDateTime.now();
}
