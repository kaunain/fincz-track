package com.fincz.track.market.repository;

import com.fincz.track.market.entity.StockPrice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StockPriceRepository extends JpaRepository<StockPrice, Long> {
    Optional<StockPrice> findBySymbolIgnoreCase(String symbol);
}
