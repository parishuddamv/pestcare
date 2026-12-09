package com.pestcare.staff;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PayoutRepository extends JpaRepository<Payout, Long> {

    List<Payout> findByMonth(String month);

    Optional<Payout> findByUserIdAndMonth(Long userId, String month);
}
