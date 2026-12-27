package com.fincz.track.portfolio.repository;

import com.fincz.track.portfolio.entity.Investment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InvestmentRepository extends JpaRepository<Investment, Long> {
    List<Investment> findByUserEmail(String userEmail);
    Page<Investment> findByUserEmail(String userEmail, Pageable pageable);
    List<Investment> findByUserEmailAndTypeIgnoreCase(String userEmail, String type);
    Optional<Investment> findByIdAndUserEmail(Long id, String userEmail);
}
