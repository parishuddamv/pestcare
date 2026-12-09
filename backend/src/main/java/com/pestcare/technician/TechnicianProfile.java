package com.pestcare.technician;

import com.pestcare.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "technician_profiles")
@Getter
@Setter
public class TechnicianProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    /** Comma-separated pest types, e.g. "TERMITE,COCKROACH". Empty means all. */
    private String skills;
    private Double baseLat;
    private Double baseLng;
    private String baseArea;
    /** Pest control operator licence number (state agriculture dept). */
    private String licenseNo;
    private boolean available = true;

    public boolean canDo(String pestType) {
        if (skills == null || skills.isBlank()) return true;
        for (String s : skills.split(",")) {
            if (s.trim().equalsIgnoreCase(pestType) || s.trim().equalsIgnoreCase("GENERAL")) return true;
        }
        return false;
    }
}
