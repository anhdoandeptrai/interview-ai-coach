import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';

export class CompleteDocumentDto {
  @ApiPropertyOptional({ example: 'a'.repeat(64) })
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{64}$/i)
  sha256?: string;
}
