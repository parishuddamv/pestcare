package com.pestcare.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "addresses")
@Getter
@Setter
public class Address {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    private String label;
    private String line1;
    private String line2;
    private String city;
    private String state;
    private String pincode;
    private Double lat;
    private Double lng;

    /** Set when this address is a site of a business client account. */
    private Long businessAccountId;
    private String siteName;
    private LocalDateTime createdAt = LocalDateTime.now();

    public String singleLine() {
        StringBuilder sb = new StringBuilder(line1);
        if (line2 != null && !line2.isBlank()) sb.append(", ").append(line2);
        sb.append(", ").append(city).append(", ").append(state).append(" - ").append(pincode);
        return sb.toString();
    }
}
