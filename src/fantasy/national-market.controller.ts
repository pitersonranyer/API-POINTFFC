import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminGuard } from '../auth/admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { NationalMarketService } from './national-market.service';

@ApiTags('fantasy')
@Controller('fantasy/mercado-nacional')
export class NationalMarketController {
  constructor(private readonly service: NationalMarketService) {}
  @Get()
  latest() {return this.service.latest();}
  @Post('sincronizar')
  @ApiBearerAuth('jwt')
  @UseGuards(JwtAuthGuard,AdminGuard)
  sync(@Query('temporada') temporada:string,@Query('rodada') rodada:string) {
    return this.service.sync(Number(temporada),Number(rodada));
  }
}
