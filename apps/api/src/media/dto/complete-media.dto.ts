import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';

export class CompleteMediaDto {
  @ApiPropertyOptional({ description: 'SHA-256 checksum of the uploaded media' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{64}$/i)
  sha256?: string;
}
