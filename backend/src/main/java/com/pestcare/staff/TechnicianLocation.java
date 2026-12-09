package com.pestcare.staff;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** Latest known position of a technician. Only accepted while they are checked in (on shift). */
@Entity
@Table(name = "technician_locations")
@Getter
@Setter
public class TechnicianLocation {

    @Id
    @Column(name = "user_id")
    private Long userId;

    private double lat;
    private double lng;
    private Double accuracy;
    private Long bookingId;
    private LocalDateTime updatedAt;
}
