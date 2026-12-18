import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApiFutebolV2Client } from './api-futebol-v2.client';
import { FantasyController } from './fantasy.controller';
import { FantasyService } from './fantasy.service';

import { AuthModule } from '../auth/auth.module';
import { AdminGuard } from '../auth/admin.guard';
import { NationalMarketController } from './national-market.controller';
import { NationalMarketService } from './national-market.service';

@Module({ imports: [ConfigModule, AuthModule], controllers: [FantasyController, NationalMarketController], providers: [FantasyService, ApiFutebolV2Client, AdminGuard, NationalMarketService] })
export class FantasyModule {}

