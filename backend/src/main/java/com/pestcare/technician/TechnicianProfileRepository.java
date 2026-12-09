package com.pestcare.technician;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TechnicianProfileRepository extends JpaRepository<TechnicianProfile, Long> {

    Optional<TechnicianProfile> findByUserId(Long userId);

    List<TechnicianProfile> findAllByOrderByUserNameAsc();
}
