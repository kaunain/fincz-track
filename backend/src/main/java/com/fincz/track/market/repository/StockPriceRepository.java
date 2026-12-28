package com.fincz.track.market.repository;

import com.fincz.track.market.entity.StockPrice;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockPriceRepository extends JpaRepository<StockPrice, Long> {
    Optional<StockPrice> findBySymbolIgnoreCase(String symbol);
}
