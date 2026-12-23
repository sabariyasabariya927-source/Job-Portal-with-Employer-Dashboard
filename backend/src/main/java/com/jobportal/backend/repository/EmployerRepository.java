package com.jobportal.backend.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.jobportal.backend.entity.Employer;

public interface EmployerRepository extends JpaRepository<Employer, Long> {

    Optional<Employer> findFirstByUserIDOrderByEmployerIDAsc(Long userID);
}
