-- Additive: no changes to the legacy Cartola or Champions tables.
CREATE TABLE IF NOT EXISTS `FANTASY_MERCADO_NACIONAL` (
  `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
  `temporada` SMALLINT UNSIGNED NOT NULL,
  `rodada` TINYINT UNSIGNED NOT NULL,
  `capturadoEm` DATETIME(3) NOT NULL,
  `hash` CHAR(64) NOT NULL,
  `dados` JSON NOT NULL,
  `criadoEm` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `FMN_ESCOPO_HASH_key` (`temporada`, `rodada`, `hash`),
  INDEX `FMN_MERCADO_idx` (`temporada`, `rodada`, `capturadoEm`, `id`),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
