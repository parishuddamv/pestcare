package com.pestcare.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AddressRepository extends JpaRepository<Address, Long> {

    List<Address> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Address> findByBusinessAccountIdOrderBySiteNameAsc(Long businessAccountId);
}
