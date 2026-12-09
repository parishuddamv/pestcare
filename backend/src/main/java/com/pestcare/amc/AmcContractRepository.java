package com.pestcare.amc;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface AmcContractRepository extends JpaRepository<AmcContract, Long> {

    List<AmcContract> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    List<AmcContract> findAllByOrderByCreatedAtDesc();

    List<AmcContract> findByAddress_BusinessAccountIdOrderByCreatedAtDesc(Long businessAccountId);

    List<AmcContract> findByStatus(AmcContract.Status status);

    long countByStatus(AmcContract.Status status);

    List<AmcContract> findByStatusAndEndDateBetweenAndRenewalRemindedFalse(AmcContract.Status status,
                                                                          LocalDate from, LocalDate to);

    long countByStatusAndEndDateBetween(AmcContract.Status status, LocalDate from, LocalDate to);

    List<AmcContract> findByStatusAndEndDateBefore(AmcContract.Status status, LocalDate date);
}
