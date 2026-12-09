package com.pestcare.business;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BusinessAccountRepository extends JpaRepository<BusinessAccount, Long> {

    List<BusinessAccount> findAllByOrderByNameAsc();
}
